// Change status (Phase 1b spec 5.5, ADR 0018): the only way staff change a Case's status, which is
// read-only for them. As with Move stage, the person's own access proves they may edit the Case, the
// App writes the status, and a Note records who changed it.
import { CASE_MOVES, inTime, neededFor, resumeClock, type CaseStatus, type CloseField } from '../logic/case-status';
import { CASE_CAUSE_LABELS, CASE_RESOLUTION_LABELS, CASE_STATUS_LABELS, labelOf } from '../logic/labels';
import { caseDueAt, readCase, routeCase } from './case-routing';
import { gql, localTime, nodes, workingTime } from './crm';
import { currentMember, mayEdit, personGql } from './staff';
import { openWorkOrdersOf } from './work-orders';

export type ChangeStatusRequest = { caseId: string; status: string; resolution?: string | null; cause?: string | null; reason?: string | null };
type Answer = { status: number; body: { status: string } | { error: string; missing?: CloseField[] } };
const refuse = (status: number, error: string): Answer => ({ status, body: { error } });

const NEEDED: Record<CloseField, string> = { resolution: 'kết quả', cause: 'nguyên nhân', reason: 'lý do' };
const has = (values: object, value: unknown) => Object.keys(values).includes(value as string);
const MAX_REASON = 500;

type StoredCase = {
  id: string;
  subject: string | null;
  status: CaseStatus;
  caseType: string | null;
  ownerId: string | null;
  dueAt: string | null;
  pausedAt: string | null;
  pausedMinutes: number | null;
  resolution: string | null;
  cause: string | null;
  closedAt: string | null;
  reopenedCount: number | null;
};

/** Away: in at least one Team, and marked unavailable in all of theirs. */
async function isAway(memberId: string): Promise<boolean> {
  const answer = await gql('query($id: UUID!) { teamMemberships(filter: { memberId: { eq: $id } }, first: 50) { edges { node { available } } } }', { id: memberId });
  const memberships = nodes<{ available: boolean }>(answer.teamMemberships);
  return memberships.length > 0 && memberships.every((m) => !m.available);
}

export async function changeCaseStatus(request: ChangeStatusRequest | null, now = new Date()): Promise<Answer> {
  const to = request?.status as CaseStatus;
  if (!request?.caseId || !has(CASE_MOVES, to)) return refuse(400, 'Hãy gửi phiếu và trạng thái cần chuyển đến.');

  let c: StoredCase | undefined;
  try {
    const answer = await personGql(
      `query($id: UUID!) { cases(filter: { id: { eq: $id } }) { edges { node {
        id subject status caseType ownerId dueAt pausedAt pausedMinutes resolution cause closedAt reopenedCount } } } }`,
      { id: request.caseId },
    );
    c = answer.cases.edges[0]?.node;
  } catch {
    return refuse(403, 'Bạn không được xử lý phiếu này.');
  }
  if (!c) return refuse(404, 'Không tìm thấy phiếu này.');
  if (c.status === to) return { status: 200, body: { status: to } };
  if (!CASE_MOVES[c.status].includes(to)) {
    return refuse(422, `Không thể chuyển phiếu từ "${CASE_STATUS_LABELS[c.status]}" sang "${CASE_STATUS_LABELS[to]}".`);
  }

  const reason = typeof request.reason === 'string' ? request.reason.trim().slice(0, MAX_REASON) : '';
  const given: Record<CloseField, boolean> = {
    resolution: has(CASE_RESOLUTION_LABELS, request.resolution),
    cause: has(CASE_CAUSE_LABELS, request.cause),
    reason: !!reason,
  };
  const missing = neededFor(c.status, to).filter((f) => !given[f]);
  if (missing.length) {
    return {
      status: 422,
      body: { error: `Hãy nhập ${missing.map((f) => NEEDED[f]).join(' và ')} trước khi ${to === 'CLOSED' ? 'đóng' : 'mở lại'} phiếu.`, missing },
    };
  }

  if (!(await mayEdit('Case', c.id, { subject: c.subject }))) return refuse(403, 'Bạn không được sửa phiếu này.');

  // The status keeps saying where the work is, and closing would leave it undone (spec 5.6).
  if (to === 'CLOSED' || c.status === 'WAITING_ON_BACK_OFFICE') {
    const open = await openWorkOrdersOf(c.id);
    if (open) return refuse(422, `Phiếu còn ${open} yêu cầu nghiệp vụ chưa xong. Hãy hoàn thành hoặc huỷ yêu cầu trước.`);
  }

  const data: Record<string, unknown> = { status: to };
  const notes: string[] = [];
  let routeAgain = false;
  if (c.status === 'WAITING_ON_CUSTOMER') {
    Object.assign(data, resumeClock(c, now, await workingTime()));
  }
  if (to === 'WAITING_ON_CUSTOMER') data.pausedAt = now.toISOString();
  if (to === 'CLOSED') {
    const dueAt = (data.dueAt ?? c.dueAt) as string | null;
    Object.assign(data, { resolution: request.resolution, cause: request.cause, closedAt: now.toISOString(), closedInTime: inTime(dueAt, now) });
    notes.push(`Kết quả: ${labelOf(CASE_RESOLUTION_LABELS, request.resolution)}`, `Nguyên nhân: ${labelOf(CASE_CAUSE_LABELS, request.cause)}`);
  }
  if (c.status === 'CLOSED') {
    routeAgain = !c.ownerId || (await isAway(c.ownerId));
    const clockStartedAt = now.toISOString();
    Object.assign(data, {
      clockStartedAt,
      dueAt: await caseDueAt({ caseType: c.caseType, openedAt: clockStartedAt }),
      ...{ warned: false, overdue: false, pausedAt: null, pausedMinutes: 0 },
      ...{ resolution: null, cause: null, closedAt: null, closedInTime: null },
      reopenedCount: (c.reopenedCount ?? 0) + 1,
      ...(routeAgain ? { ownerId: null } : {}),
    });
    notes.push(
      `Lý do mở lại: ${reason}`,
      `Lần đóng trước: ${c.closedAt ? localTime(c.closedAt) : 'không rõ'}; kết quả: ${labelOf(CASE_RESOLUTION_LABELS, c.resolution)}; nguyên nhân: ${labelOf(CASE_CAUSE_LABELS, c.cause)}`,
    );
  }

  // Only from the status that was read: of two people at once, the second is told to look again.
  const { updateCases } = await gql(
    'mutation($id: UUID!, $data: CaseUpdateInput!) { updateCases(filter: { and: [{ id: { eq: $id } }, { status: { eq: ' + c.status + ' } }] }, data: $data) { id } }',
    { id: c.id, data },
  );
  if (!updateCases.length) return refuse(409, 'Phiếu vừa được người khác đổi trạng thái. Hãy tải lại phiếu.');

  const note = await gql('mutation($data: NoteCreateInput!) { createNote(data: $data) { id } }', {
    data: {
      title: `Trạng thái: ${CASE_STATUS_LABELS[c.status]} → ${CASE_STATUS_LABELS[to]}`,
      bodyV2: { markdown: [`${(await currentMember())?.name ?? 'một nhân viên'} đã đổi bằng nút Đổi trạng thái.`, ...notes].join('\n\n') },
    },
  });
  await gql('mutation($data: NoteTargetCreateInput!) { createNoteTarget(data: $data) { id } }', { data: { noteId: note.createNote.id, targetCaseId: c.id } });

  // Last: the Case is already open with its deadline, so if this fails it waits in Unassigned cases.
  if (routeAgain) await routeCase((await readCase(c.id))!, now);
  return { status: 200, body: { status: to } };
}
