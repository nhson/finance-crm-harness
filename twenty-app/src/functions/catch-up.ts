// Catch-up for new Leads and Cases that routing missed (Phase 1a spec 5.1, 5.7). Routing runs once,
// on the created event. If that run is lost (a restart, an API limit, a timeout), Twenty does not
// try it again, so the scheduled scans route what it left behind.
import { gql, LEAD_STAGES, nodes } from './crm';
import { CASE_QUERY_FIELDS, routeCase, type Case } from './case-routing';
import { assignLead, LEAD_FIELDS, type Lead } from './lead-routing';

const MINUTE = 60_000;
/** A record's own routing run gets this long to arrive before the scan takes over. */
const GRACE = 2 * MINUTE;
/** Older records are left alone: a person may have left them unassigned on purpose. */
const MAX_AGE = 24 * 60 * MINUTE;
/** Per run, so a large backlog cannot use up the scan's time; the next run takes the rest. */
const BATCH = 50;

type WithTasks = { taskTargets: { edges: { node: { task: { createdByWorkflow: boolean | null } | null } }[] } };
const TASKS = 'taskTargets(first: 50) { edges { node { task { createdByWorkflow } } } }';
/** Routing did run, and could not assign the record: its Task says so. */
const reported = (record: WithTasks) => nodes(record.taskTargets).some((t) => t.task?.createdByWorkflow);

const createdWindow = (now: Date) => ({ after: new Date(now.getTime() - MAX_AGE).toISOString(), before: new Date(now.getTime() - GRACE).toISOString() });

async function routeEach<T extends { id: string } & WithTasks>(what: string, records: T[], route: (record: T) => Promise<{ outcome: string }>): Promise<Record<string, number>> {
  const tally: Record<string, number> = {};
  for (const record of records.filter((r) => !reported(r))) {
    // One record failing must not stop the others; the next run tries it again.
    const outcome = await route(record).then((r) => r.outcome, (error: Error) => {
      console.error(`catch-up: ${what} ${record.id} failed: ${error.message}`);
      return 'failed';
    });
    tally[`catch-up ${outcome}`] = (tally[`catch-up ${outcome}`] ?? 0) + 1;
  }
  return tally;
}

/** Routes new Leads with no owner, no deadline, no recorded call and no "not routed" Task, outside the Import pool. */
export async function routeMissedLeads(now = new Date()): Promise<Record<string, number>> {
  const answer = await gql(
    `query($after: DateTime, $before: DateTime) { opportunities(
      filter: { and: [{ stage: { eq: ${LEAD_STAGES[0]} } }, { ownerId: { is: NULL } }, { firstContactDueAt: { is: NULL } }, { or: [{ inImportPool: { eq: false } }, { inImportPool: { is: NULL } }] }, { createdAt: { gte: $after } }, { createdAt: { lt: $before } }] },
      first: ${BATCH}, orderBy: [{ createdAt: AscNullsLast }]) { edges { node { ${LEAD_FIELDS} failedAttempts ${TASKS} } } } }`,
    createdWindow(now),
  );
  const leads = nodes<Lead & WithTasks & { failedAttempts: number | null }>(answer.opportunities).filter((l) => !l.failedAttempts);
  return routeEach('Lead', leads, (lead) => assignLead(lead));
}

/** Gives new Cases with no deadline theirs, and an owner if nobody owns them. */
export async function routeMissedCases(now = new Date()): Promise<Record<string, number>> {
  const answer = await gql(
    `query($after: DateTime, $before: DateTime) { cases(
      filter: { and: [{ status: { neq: CLOSED } }, { dueAt: { is: NULL } }, { createdAt: { gte: $after } }, { createdAt: { lt: $before } }] },
      first: ${BATCH}, orderBy: [{ createdAt: AscNullsLast }]) { edges { node { ${CASE_QUERY_FIELDS} ${TASKS} } } } }`,
    createdWindow(now),
  );
  return routeEach('Case', nodes<Case & WithTasks>(answer.cases), (c) => routeCase(c));
}
