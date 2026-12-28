// Work orders (Phase 1b spec 5.6, ADR 0019): work a Case needs from the Back office or Card operations
// Team. Raised from the Case page, or by the App itself for a lost or stolen card. While one is open
// the Case waits on the back office with its clock running; the last one finished returns it.
import { resumeClock } from '../logic/case-status';
import { WORK_ORDER_STATUS_LABELS, WORK_TYPE_LABELS } from '../logic/labels';
import { pickMember } from '../logic/routing';
import {
  DEFAULT_HOURS, isCardGone, isNewlyOverdue, OPEN_WORK_ORDER_STATUSES, urgentKey, WORK_ORDER_MOVES, workOrderDueAt,
  type WorkOrderHours, type WorkOrderStatus, type WorkType,
} from '../logic/work-orders';
import { caseTeam, caseTitle } from './case-routing';
import { gql, localTime, markAssigned, nodes, notify, openWorkOrderCounts, readTeam, teamLeadOrManagers, workingTime, type Team } from './crm';
import { currentMember, mayEdit, personGql } from './staff';

const OPEN = `status: { in: [${OPEN_WORK_ORDER_STATUSES.join(', ')}] }`;
const MINUTE = 60_000;
/** What a run is still writing is left alone for this long before the scan repairs it. */
const GRACE = 2 * MINUTE;

type Answer = { status: number; body: Record<string, unknown> };
const refuse = (status: number, error: string): Answer => ({ status, body: { error } });

type Setting = WorkOrderHours & { backOfficeTeamId: string | null; cardOperationsTeamId: string | null };

async function readSetting(): Promise<Setting> {
  const answer = await gql('{ serviceSettings(first: 1, orderBy: [{ createdAt: AscNullsLast }]) { edges { node { backOfficeTeamId cardOperationsTeamId workOrderHours urgentHours } } } }');
  const [setting] = nodes<Partial<Setting>>(answer.serviceSettings);
  return {
    backOfficeTeamId: setting?.backOfficeTeamId ?? null,
    cardOperationsTeamId: setting?.cardOperationsTeamId ?? null,
    workOrderHours: setting?.workOrderHours ?? DEFAULT_HOURS.workOrderHours,
    urgentHours: setting?.urgentHours ?? DEFAULT_HOURS.urgentHours,
  };
}

type Plan = { team: Team | undefined; membershipId: string | null; ownerId: string | null; dueAt: string };

/**
 * Who does a Work order and by when: the type's Team, its members in turn within their limits, as
 * Cases are routed. With nobody free an urgent one goes to the Team lead; any other waits unowned.
 */
async function planWork(workType: WorkType, urgent: boolean, now: Date): Promise<Plan> {
  const setting = await readSetting();
  // An urgent deadline needs no calendar, so a broken one cannot hold up a lost card.
  const dueAt = workOrderDueAt(now, urgent, setting, urgent ? (start) => start : (await workingTime()).add).toISOString();
  const teamId = workType === 'BLOCK_CARD' ? setting.cardOperationsTeamId : setting.backOfficeTeamId;
  const team = teamId ? await readTeam(teamId) : undefined;
  const members = team?.memberships ?? [];
  const picked = pickMember(members, await openWorkOrderCounts(members.map((m) => m.memberId).filter((id): id is string => !!id)));
  return { team, membershipId: picked?.id ?? null, ownerId: picked?.memberId ?? (urgent ? (team?.leadId ?? null) : null), dueAt };
}

/** After a Work order has its place: the member's turn is used, and whoever must act hears of it. */
async function announce(w: { id: string; name: string }, urgent: boolean, plan: Plan, now: Date): Promise<void> {
  if (plan.membershipId) await markAssigned(plan.membershipId, now);
  if (urgent) {
    await notify({
      title: `Khoá thẻ gấp: ${w.name}`,
      body: `Khách báo mất thẻ hoặc bị đánh cắp thẻ. Hãy khoá thẻ trên hệ thống thẻ trước ${localTime(plan.dueAt)}, rồi bấm Cập nhật yêu cầu để ghi kết quả. CRM không tự khoá được thẻ.${plan.membershipId ? '' : ' Không có thành viên nào trong nhóm đang sẵn sàng.'}`,
      assigneeIds: plan.ownerId ? [plan.ownerId] : await teamLeadOrManagers(plan.team),
      dueAt: new Date(plan.dueAt),
      target: { workOrderId: w.id },
    });
  } else if (!plan.ownerId) {
    await notify({
      title: `Yêu cầu nghiệp vụ chưa được phân công: ${w.name}`,
      body: plan.team
        ? `Không ai trong nhóm ${plan.team.name} nhận được yêu cầu này: mọi thành viên đều không sẵn sàng hoặc đã đủ việc. Hãy tự phân công.`
        : 'Chưa chọn nhóm nhận yêu cầu này. Hãy chọn nhóm trong Cài đặt → Cài đặt dịch vụ, rồi tự phân công.',
      assigneeIds: await teamLeadOrManagers(plan.team),
      target: { workOrderId: w.id },
    });
  }
}

/**
 * Puts a Case on "waiting on back office", its clock running: one that waited on the customer takes up
 * its deadline again. False when the Case is closed or gone.
 */
async function moveToBackOffice(caseId: string, now: Date, more: Record<string, unknown> = {}): Promise<boolean> {
  // Someone may change the status between reading and writing; then it is read again.
  for (let attempt = 0; attempt < 3; attempt++) {
    const answer = await gql('query($id: UUID!) { cases(filter: { id: { eq: $id } }) { edges { node { status dueAt pausedAt pausedMinutes } } } }', { id: caseId });
    const [c] = nodes<{ status: string; dueAt: string | null; pausedAt: string | null; pausedMinutes: number | null }>(answer.cases);
    if (!c || c.status === 'CLOSED') return false;
    const data = {
      status: 'WAITING_ON_BACK_OFFICE',
      ...(c.status === 'WAITING_ON_CUSTOMER' ? resumeClock(c, now, await workingTime()) : {}),
      ...more,
    };
    const { updateCases } = await gql(
      `mutation($id: UUID!, $data: CaseUpdateInput!) { updateCases(filter: { and: [{ id: { eq: $id } }, { status: { eq: ${c.status} } }] }, data: $data) { id } }`,
      { id: caseId, data },
    );
    if (updateCases.length) return true;
  }
  throw new Error(`Case ${caseId} kept changing status`);
}

export async function openWorkOrdersOf(caseId: string): Promise<number> {
  return (await gql(`query($id: UUID!) { workOrders(filter: { caseId: { eq: $id }, ${OPEN} }) { totalCount } }`, { id: caseId })).workOrders.totalCount;
}

/** Puts a Case with no open Work order left back in progress and tells its owner, once. */
async function returnCase(caseId: string): Promise<boolean> {
  if (await openWorkOrdersOf(caseId)) return false;
  // Of two last ones finished at once, only the first finds the Case still waiting.
  const { updateCases } = await gql(
    'mutation($id: UUID!) { updateCases(filter: { and: [{ id: { eq: $id } }, { status: { eq: WAITING_ON_BACK_OFFICE } }] }, data: { status: IN_PROGRESS }) { id subject caseType ownerId dueAt } }',
    { id: caseId },
  );
  const c = updateCases[0];
  if (!c) return false;
  await notify({
    title: `Phiếu quay lại xử lý: ${caseTitle(c)}`,
    body: `Phiếu "${caseTitle(c)}" không còn yêu cầu nghiệp vụ nào đang mở. Hãy xem kết quả trong phiếu và trả lời khách.${c.dueAt ? ` Hạn xử lý: ${localTime(c.dueAt)}.` : ''}`,
    assigneeIds: c.ownerId ? [c.ownerId] : await teamLeadOrManagers(await caseTeam(c.caseType)),
    target: { caseId: c.id },
  });
  return true;
}

const byKey = async (requestKey: string): Promise<string | undefined> =>
  (await gql('query($key: String) { workOrders(filter: { requestKey: { eq: $key } }) { edges { node { id } } } }', { key: requestKey })).workOrders.edges[0]?.node.id;

type NewWorkOrder = { caseId: string; name: string; workType: WorkType; description: string; urgent: boolean; requestKey: string };

/** Raises one Work order per request key; undefined when the Case is closed. */
async function raise(w: NewWorkOrder, now: Date): Promise<string | undefined> {
  const earlier = await byKey(w.requestKey);
  if (earlier) return earlier;
  const plan = await planWork(w.workType, w.urgent, now);
  // The Case first: whoever is closing it at this moment is then told to look again.
  if (!(await moveToBackOffice(w.caseId, now, w.urgent ? { cardNotBlocked: true } : {}))) return undefined;

  let id: string;
  try {
    const answer = await gql('mutation($data: WorkOrderCreateInput!) { createWorkOrder(data: $data) { id } }', {
      data: { ...w, status: 'OPEN', teamId: plan.team?.id ?? null, ownerId: plan.ownerId, dueAt: plan.dueAt },
    });
    id = answer.createWorkOrder.id;
  } catch (error) {
    // Another run with this key was first: the unique key let only one in.
    const winner = await byKey(w.requestKey);
    if (winner) return winner;
    throw error;
  }
  await announce({ id, name: w.name }, w.urgent, plan, now);
  return id;
}

/** A Case marked Lost or Stolen gets its one urgent Block card Work order (CS-40). */
export async function raiseUrgent(caseId: string, now = new Date()): Promise<{ outcome: string }> {
  const answer = await gql('query($id: UUID!) { cases(filter: { id: { eq: $id } }) { edges { node { subject status cardRequestReason cardNotBlocked } } } }', { id: caseId });
  const [c] = nodes<{ subject: string | null; status: string; cardRequestReason: string | null; cardNotBlocked: boolean | null }>(answer.cases);
  if (!c || c.status === 'CLOSED') return { outcome: 'skipped' };
  if (!isCardGone(c.cardRequestReason)) {
    // Marked by mistake and corrected: the warning goes once no urgent Work order is open.
    if (c.cardNotBlocked) await clearCardWarning(caseId);
    return { outcome: 'not-urgent' };
  }
  const [earlier] = nodes<{ status: string }>((await gql('query($key: String) { workOrders(filter: { requestKey: { eq: $key } }) { edges { node { status } } } }', { key: urgentKey(caseId) })).workOrders);
  if (earlier) {
    // Never a second one; but marked again after a cancelled one, the Case must warn again.
    if (earlier.status !== 'DONE' && !c.cardNotBlocked) await setCardWarning(caseId, true);
    return { outcome: 'already-raised' };
  }
  const id = await raise(
    { caseId, name: `${WORK_TYPE_LABELS.BLOCK_CARD}: ${caseTitle(c)}`, workType: 'BLOCK_CARD', description: 'Khách báo mất thẻ hoặc bị đánh cắp thẻ.', urgent: true, requestKey: urgentKey(caseId) },
    now,
  );
  return { outcome: id ? 'raised' : 'skipped' };
}

const setCardWarning = (caseId: string, cardNotBlocked: boolean) =>
  gql('mutation($id: UUID!, $on: Boolean) { updateCase(id: $id, data: { cardNotBlocked: $on }) { id } }', { id: caseId, on: cardNotBlocked });

async function clearCardWarning(caseId: string): Promise<void> {
  const open = await gql(`query($key: String) { workOrders(filter: { requestKey: { eq: $key }, ${OPEN} }) { totalCount } }`, { key: urgentKey(caseId) });
  if (!open.workOrders.totalCount) await setCardWarning(caseId, false);
}

type StoredWorkOrder = { id: string; name: string | null; workType: WorkType | null; urgent: boolean | null; status: WorkOrderStatus; ownerId: string | null; teamId: string | null; caseId: string | null; dueAt: string | null; overdue: boolean | null };
const FIELDS = 'id name workType urgent status ownerId teamId caseId dueAt overdue';

/** A Work order added on screen without the form: it gets its Team, owner and deadline here. */
export async function routeWorkOrder(id: string, now = new Date()): Promise<{ outcome: string }> {
  const answer = await gql(`query($id: UUID!) { workOrders(filter: { id: { eq: $id } }) { edges { node { ${FIELDS} } } } }`, { id });
  const [w] = nodes<StoredWorkOrder>(answer.workOrders);
  if (!w || w.dueAt || !OPEN_WORK_ORDER_STATUSES.includes(w.status)) return { outcome: 'skipped' };
  if (w.caseId && !(await moveToBackOffice(w.caseId, now))) {
    await update(id, { status: 'CANCELLED', result: 'Phiếu đã đóng.', finishedAt: now.toISOString() });
    return { outcome: 'case-closed' };
  }
  const plan = await planWork(w.workType ?? 'SYSTEM_CHANGE', false, now);
  const kept = w.ownerId ? { ...plan, ownerId: w.ownerId, membershipId: null } : plan;
  const name = w.name || WORK_TYPE_LABELS[w.workType ?? 'SYSTEM_CHANGE'];
  await update(id, { name, teamId: w.teamId ?? plan.team?.id ?? null, ownerId: kept.ownerId, dueAt: plan.dueAt });
  await announce({ id, name }, false, kept, now);
  return { outcome: kept.ownerId ? 'assigned' : 'nobody-free' };
}

const update = (id: string, data: Record<string, unknown>) =>
  gql('mutation($id: UUID!, $data: WorkOrderUpdateInput!) { updateWorkOrder(id: $id, data: $data) { id } }', { id, data });

const MAX_TEXT = 2000;
const text = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, MAX_TEXT) : '');

export type RaiseRequest = { caseId: string; workType: string; description: string; requestId: string };

/** The Raise work order button. */
export async function raiseWorkOrder(request: RaiseRequest | null, now = new Date()): Promise<Answer> {
  const description = text(request?.description);
  if (!request?.caseId || !request.requestId || !Object.keys(WORK_TYPE_LABELS).includes(request.workType)) return refuse(400, 'Hãy gửi phiếu và loại yêu cầu.');
  if (!description) return refuse(422, 'Hãy mô tả việc cần làm.');

  let c: { id: string; subject: string | null; status: string } | undefined;
  try {
    c = (await personGql('query($id: UUID!) { cases(filter: { id: { eq: $id } }) { edges { node { id subject status } } } }', { id: request.caseId })).cases.edges[0]?.node;
  } catch {
    return refuse(403, 'Bạn không được xử lý phiếu này.');
  }
  if (!c) return refuse(404, 'Không tìm thấy phiếu này.');
  if (!(await mayEdit('Case', c.id, { subject: c.subject }))) return refuse(403, 'Bạn không được sửa phiếu này.');

  const workType = request.workType as WorkType;
  const id = await raise({ caseId: c.id, name: `${WORK_TYPE_LABELS[workType]}: ${caseTitle(c)}`, workType, description, urgent: false, requestKey: `form:${c.id}:${String(request.requestId).slice(0, 64)}` }, now);
  return id ? { status: 201, body: { workOrderId: id } } : refuse(422, 'Phiếu đã đóng. Hãy mở lại phiếu trước khi tạo yêu cầu nghiệp vụ.');
}

export type UpdateRequest = { workOrderId: string; status: string; result?: string | null };

/** The Update work order button: start, finish or cancel. Done needs a result. */
export async function updateWorkOrder(request: UpdateRequest | null, now = new Date()): Promise<Answer> {
  const to = request?.status as WorkOrderStatus;
  if (!request?.workOrderId || !Object.keys(WORK_ORDER_MOVES).includes(to)) return refuse(400, 'Hãy gửi yêu cầu và trạng thái cần chuyển đến.');

  let w: StoredWorkOrder | undefined;
  try {
    w = (await personGql(`query($id: UUID!) { workOrders(filter: { id: { eq: $id } }) { edges { node { ${FIELDS} } } } }`, { id: request.workOrderId })).workOrders.edges[0]?.node;
  } catch {
    return refuse(403, 'Bạn không được xử lý yêu cầu này.');
  }
  if (!w) return refuse(404, 'Không tìm thấy yêu cầu này.');
  if (w.status === to) return { status: 200, body: { status: to } };
  if (!WORK_ORDER_MOVES[w.status].includes(to)) return refuse(422, `Không thể chuyển yêu cầu từ "${WORK_ORDER_STATUS_LABELS[w.status]}" sang "${WORK_ORDER_STATUS_LABELS[to]}".`);
  const result = text(request.result);
  if (to === 'DONE' && !result) return refuse(422, 'Hãy ghi kết quả trước khi hoàn thành.');
  if (!(await mayEdit('WorkOrder', w.id, { name: w.name }))) return refuse(403, 'Bạn không được sửa yêu cầu này.');

  const finished = to !== 'IN_PROGRESS';
  const data = {
    status: to,
    ...(finished ? { result, finishedAt: now.toISOString() } : {}),
    // Whoever takes up one nobody owns, owns it.
    ...(w.ownerId ? {} : { ownerId: (await currentMember())?.id ?? null }),
  };
  const { updateWorkOrders } = await gql(
    `mutation($id: UUID!, $data: WorkOrderUpdateInput!) { updateWorkOrders(filter: { and: [{ id: { eq: $id } }, { status: { eq: ${w.status} } }] }, data: $data) { id } }`,
    { id: w.id, data },
  );
  if (!updateWorkOrders.length) return refuse(409, 'Yêu cầu vừa được người khác cập nhật. Hãy tải lại trang.');

  if (finished && w.caseId) {
    // Cancelled, the card is still not confirmed as blocked, and the Case goes on saying so, unless
    // its reason has been corrected in the meantime.
    if (w.urgent && to === 'DONE') await setCardWarning(w.caseId, false);
    else if (w.urgent) await raiseUrgent(w.caseId, now);
    await returnCase(w.caseId);
  }
  return { status: 200, body: { status: to } };
}

async function tellOverdue(w: StoredWorkOrder): Promise<void> {
  const team = w.teamId ? await readTeam(w.teamId) : undefined;
  await notify({
    title: `Yêu cầu nghiệp vụ quá hạn: ${w.name}`,
    body: `Yêu cầu "${w.name}" có hạn ${localTime(w.dueAt!)} nhưng vẫn chưa hoàn thành${w.ownerId ? '' : ' và chưa có người phụ trách'}. Hãy trao đổi với người phụ trách hoặc phân công lại.`,
    assigneeIds: await teamLeadOrManagers(team),
    target: { workOrderId: w.id },
  });
  await update(w.id, { overdue: true });
}

/**
 * Every 5 minutes: tells Team leads about overdue Work orders, and repairs what a lost run left
 * behind: an unrouted Work order, a lost card without its urgent one, a Case out of step with its
 * Work orders.
 */
export async function scanWorkOrders(now = new Date()): Promise<Record<string, number>> {
  const settled = new Date(now.getTime() - GRACE).toISOString();
  const tally: Record<string, number> = {};
  const each = async <T extends { id: string }>(records: T[], act: (record: T) => Promise<string | undefined>) => {
    for (const record of records) {
      // One record failing must not stop the others; the next run tries it again.
      const outcome = await act(record).catch((error: Error) => {
        console.error(`work-order-scan: ${record.id} failed: ${error.message}`);
        return 'failed';
      });
      if (outcome) tally[outcome] = (tally[outcome] ?? 0) + 1;
    }
  };

  // Lost cards first: they cannot wait.
  const lost = await gql(
    `query($settled: DateTime) { cases(filter: { and: [{ cardRequestReason: { in: [LOST, STOLEN] } }, { status: { neq: CLOSED } }, { updatedAt: { lt: $settled } }] }, first: 200, orderBy: [{ createdAt: DescNullsLast }]) {
      edges { node { id workOrders(first: 100) { edges { node { requestKey } } } } } } }`,
    { settled },
  );
  await each(
    nodes<any>(lost.cases).filter((c) => !nodes<any>(c.workOrders).some((w) => w.requestKey === urgentKey(c.id))),
    async (c) => ((await raiseUrgent(c.id, now)).outcome === 'raised' ? 'urgent-raised' : undefined),
  );

  const open = await gql(
    `{ workOrders(filter: { ${OPEN} }, first: 500, orderBy: [{ dueAt: AscNullsFirst }]) { edges { node { ${FIELDS} createdAt case { status } } } } }`,
  );
  await each(nodes<StoredWorkOrder & { createdAt: string; case: { status: string } | null }>(open.workOrders), async (w) => {
    if (!w.dueAt) return w.createdAt < settled ? `routed-${(await routeWorkOrder(w.id, now)).outcome}` : undefined;
    if (isNewlyOverdue(w, now)) {
      await tellOverdue(w);
      return 'overdue';
    }
    if (w.createdAt < settled && w.caseId && w.case && !['WAITING_ON_BACK_OFFICE', 'CLOSED'].includes(w.case.status)) {
      return (await moveToBackOffice(w.caseId, now)) ? 'case-moved' : undefined;
    }
    return undefined;
  });

  const waiting = await gql(
    `query($settled: DateTime) { cases(filter: { and: [{ status: { eq: WAITING_ON_BACK_OFFICE } }, { updatedAt: { lt: $settled } }] }, first: 200, orderBy: [{ updatedAt: AscNullsLast }]) {
      edges { node { id workOrders(first: 100) { edges { node { status } } } } } } }`,
    { settled },
  );
  await each(
    nodes<any>(waiting.cases).filter((c) => !nodes<any>(c.workOrders).some((w) => OPEN_WORK_ORDER_STATUSES.includes(w.status))),
    async (c) => ((await returnCase(c.id)) ? 'case-returned' : undefined),
  );
  return tally;
}
