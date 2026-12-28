// Case deadlines (Phase 1a spec 5.7, CS-34): the scheduled scan over open Cases. At the policy's
// warn-at percentage of the Case's time the owner gets a Task and `warned` is set; at dueAt
// `overdue` is set and the Team lead gets an Escalation Task. No automatic reassignment. Reads
// current state on every run, so a run missed while the server restarted is caught up by the next one.
import { caseAlert, warnAfterHours } from '../logic/case-deadlines';
import { gql, localTime, nodes, notify, policyHours, teamLeadOrManagers, workingTime } from './crm';
import { CASE_QUERY_FIELDS, caseTeam, clockStart, caseTitle, updateCase, type Case } from './case-routing';

type OpenCase = Case & { status: string; dueAt: string; warned: boolean; overdue: boolean; pausedMinutes: number | null };
type Clock = Awaited<ReturnType<typeof workingTime>>;

/**
 * When the owner is warned: the policy's warn-at percentage of the working time from the clock's
 * start to dueAt. Measured on the Case's own deadline, so the warning always comes before it, even
 * after a policy's hours change. Time paused counts for neither (Phase 1b spec 5.5).
 */
async function warnAt(c: OpenCase, clock: Clock, warnPercent: (caseType: string | null) => Promise<number | null>): Promise<Date | null> {
  const start = clockStart(c);
  const span = clock.between(start, new Date(c.dueAt));
  const hours = warnAfterHours(span, await warnPercent(c.caseType), (c.pausedMinutes ?? 0) / 60);
  return hours == null ? null : clock.add(start, hours);
}

/** One Case: the Task first, then the flag, so a failed Task is tried again on the next run. */
async function handle(c: OpenCase, now: Date, clock: Clock, warnPercent: (caseType: string | null) => Promise<number | null>): Promise<string> {
  const alert = caseAlert({ ...c, warnAt: await warnAt(c, clock, warnPercent) }, now);
  if (alert === 'overdue') {
    await notify({
      title: `Phiếu quá hạn: ${caseTitle(c)}`,
      body: `Phiếu "${caseTitle(c)}" có hạn xử lý ${localTime(c.dueAt)} nhưng vẫn chưa đóng${c.ownerId ? '' : ' và chưa có người phụ trách'}. Hãy trao đổi với người phụ trách hoặc phân công phiếu.`,
      assigneeIds: await teamLeadOrManagers(await caseTeam(c.caseType)),
      target: { caseId: c.id },
    });
    await updateCase(c.id, { overdue: true });
    return 'overdue';
  }
  if (alert === 'warn') {
    await notify({
      title: `Phiếu sắp đến hạn: ${caseTitle(c)}`,
      body: `Phiếu "${caseTitle(c)}" có hạn xử lý ${localTime(c.dueAt)}. Hãy xử lý, hoặc báo Trưởng nhóm nếu không kịp.`,
      // An unassigned Case warns whoever would be told when it is overdue.
      assigneeIds: c.ownerId ? [c.ownerId] : await teamLeadOrManagers(await caseTeam(c.caseType)),
      target: { caseId: c.id },
    });
    await updateCase(c.id, { warned: true });
    return 'warned';
  }
  return 'unchanged';
}

export async function scanCaseDeadlines(now = new Date()): Promise<Record<string, number>> {
  const answer = await gql(
    `{ cases(filter: { not: { status: { in: [CLOSED, WAITING_ON_CUSTOMER] } }, overdue: { eq: false }, dueAt: { is: NOT_NULL } }, first: 500, orderBy: [{ dueAt: AscNullsLast }]) {
      edges { node { ${CASE_QUERY_FIELDS} warned overdue pausedMinutes } } } }`,
  );
  const cases = nodes<OpenCase>(answer.cases);
  if (!cases.length) return {};
  const clock = await workingTime();
  // Each type's warn-at percentage, read once per run.
  const percents = new Map<string, Promise<number | null>>();
  const warnPercent = (caseType: string | null) => {
    const key = caseType ?? '';
    if (!percents.has(key)) percents.set(key, policyHours('CASE_TYPE', caseType).then((p) => p?.warnAtPercent ?? null));
    return percents.get(key)!;
  };

  const tally: Record<string, number> = {};
  for (const c of cases) {
    // One Case failing must not stop the others.
    const outcome = await handle(c, now, clock, warnPercent).catch((error: Error) => {
      console.error(`case-deadlines: Case ${c.id} failed: ${error.message}`);
      return 'failed';
    });
    tally[outcome] = (tally[outcome] ?? 0) + 1;
  }
  return tally;
}
