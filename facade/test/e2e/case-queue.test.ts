// The Case queue, deadlines and escalation (Phase 1a spec 5.7, acceptance B7), against the running
// stack, with a test policy: Hardship Cases get 72 working seconds, warned at 80%, and the Working
// calendar is open all day while the test runs, so the warning and the deadline come within a
// minute or so. A Case routing rule of the test's own sends Hardship Cases to a test Team. Instead
// of waiting for the 5-minute schedule, the test runs the App's case-deadlines function on demand,
// as an admin can. afterAll puts the policy and the calendar back. The test cannot pass on a day
// that is a Holiday in Settings, when the calendar is closed all day.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { inject } from 'vitest';
import { clearOfSchedule, SCHEDULE_HOOK_TIMEOUT } from './schedule.js';
import { createTestUser, removeTestUsers, signInAsAdmin, type TestUser, twentyGraphql } from './twenty-users.js';

const asAdmin = async (query: string, variables: Record<string, unknown> = {}) => {
  const { data, errors } = await twentyGraphql('graphql', inject('twenty').adminKey, query, variables);
  if (errors?.length) throw new Error(errors[0]!.message);
  return data;
};
const create = async (singular: string, data: Record<string, unknown>): Promise<string> =>
  (await asAdmin(`mutation($data:${singular}CreateInput!){ create${singular}(data:$data){ id } }`, { data }))[`create${singular}`].id;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function waitFor<T>(what: string, check: () => Promise<T | undefined>, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await check();
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}`);
    await sleep(500);
  }
}
/** Waits until the host's clock passes `iso`, plus a margin for the server's clock running behind. */
const until = async (iso: string) => sleep(Math.max(0, Date.parse(iso) + 3_000 - Date.now()));

const run = randomUUID().slice(0, 8);
const TYPE = 'HARDSHIP';
const TEST_HOURS = 0.02; // 72 seconds
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const CALENDAR_FIELDS = DAYS.flatMap((d) => [`${d}Start`, `${d}End`]);
let saved: { policyId: string; workingHours: number; warnAtPercent: number | null; calendarId: string; calendar: Record<string, string | null> } | undefined;
let adminToken: string;
let teamLead: TestUser;
let a: TestUser;
let b: TestUser;
let full: TestUser;
let away: TestUser;
let personId: string;
const created = { teams: [] as string[], rules: [] as string[], memberships: [] as string[] };
const membership: Record<string, string> = {};

type StoredCase = { ownerId: string | null; dueAt: string | null; openedAt: string; warned: boolean; overdue: boolean };
const read = async (id: string): Promise<StoredCase> =>
  (await asAdmin('query($id:UUID!){ cases(filter:{ id: { eq: $id } }){ edges { node { ownerId dueAt openedAt warned overdue } } } }', { id })).cases.edges[0].node;
const tasksFor = async (id: string) =>
  (await asAdmin('query($id:UUID!){ taskTargets(filter:{ targetCaseId: { eq: $id } }){ edges { node { task { title assigneeId createdByWorkflow } } } } }', { id })).taskTargets.edges.map(
    (e: any) => e.node.task,
  ) as { title: string; assigneeId: string; createdByWorkflow: boolean }[];

const newCase = (over: Record<string, unknown> = {}) => create('Case', { subject: `Queue ${run}`, caseType: TYPE, personId, ...over });

/** Waits until the App has set the new Case's deadline: routing has run. */
const routed = (id: string) => waitFor(`Case ${id} to be routed`, async () => ((await read(id)).dueAt ? read(id) : undefined));

/** Runs the scheduled scan now, as the schedule would, and returns its tally. */
async function runScan(): Promise<Record<string, number>> {
  const fns = await twentyGraphql('metadata', adminToken, '{ findManyLogicFunctions { id name } }');
  const fn = fns.data.findManyLogicFunctions.find((f: { name: string }) => f.name === 'case-deadlines');
  const answer = await twentyGraphql('metadata', adminToken, 'mutation($i:ExecuteOneLogicFunctionInput!){ executeOneLogicFunction(input:$i){ data status error } }', { i: { id: fn.id, payload: {} } });
  const result = answer.data?.executeOneLogicFunction;
  if (answer.errors?.length || result?.status !== 'SUCCESS') throw new Error(`case-deadlines: ${answer.errors?.[0]?.message ?? JSON.stringify(result?.error)}`);
  return result.data;
}

/** The test policy and an all-day calendar; afterAll restores both. */
async function useTestPolicy() {
  const policy = (await asAdmin(`{ deadlinePolicies(filter: { appliesTo: { eq: CASE_TYPE }, caseType: { eq: ${TYPE} } }, first: 1, orderBy: [{ createdAt: AscNullsLast }]) { edges { node { id workingHours warnAtPercent } } } }`))
    .deadlinePolicies.edges[0].node;
  const calendar = (await asAdmin(`{ workingCalendars(first: 1, orderBy: [{ createdAt: AscNullsLast }]) { edges { node { id ${CALENDAR_FIELDS.join(' ')} } } } }`)).workingCalendars.edges[0].node;
  saved = { policyId: policy.id, workingHours: policy.workingHours, warnAtPercent: policy.warnAtPercent, calendarId: calendar.id, calendar: Object.fromEntries(CALENDAR_FIELDS.map((f) => [f, calendar[f]])) };
  await asAdmin('mutation($id:UUID!){ updateDeadlinePolicy(id:$id, data:{ workingHours: 0.02, warnAtPercent: 80 }){ id } }', { id: policy.id });
  const allDay = Object.fromEntries(DAYS.flatMap((d) => [[`${d}Start`, '00:00'], [`${d}End`, '23:59']]));
  await asAdmin('mutation($id:UUID!, $data:WorkingCalendarUpdateInput!){ updateWorkingCalendar(id:$id, data:$data){ id } }', { id: calendar.id, data: allDay });
}

beforeAll(async () => {
  adminToken = await signInAsAdmin();
  await useTestPolicy();
  teamLead = await createTestUser(adminToken, 'Manager');
  [a, b, full, away] = [await createTestUser(adminToken, 'Service'), await createTestUser(adminToken, 'Service'), await createTestUser(adminToken, 'Service'), await createTestUser(adminToken, 'Service')];
  personId = await create('Person', { name: { firstName: 'Queue', lastName: run } });
  const teamId = await create('Team', { name: `Queue ${run}`, kind: 'SERVICE', leadId: teamLead.memberId });
  created.teams.push(teamId);
  created.rules.push(await create('CaseRouting', { name: `Queue ${run}`, priority: -1, caseType: TYPE, teamId, active: true }));
  // Full and away joined first, so they would be picked first if routing did not skip them.
  for (const [name, user, extra] of [
    ['full', full, { limit: 0 }],
    ['away', away, { available: false }],
    ['a', a, {}],
    ['b', b, {}],
  ] as const) {
    membership[name] = await create('TeamMembership', { name: `Queue ${run} ${name}`, teamId, memberId: user.memberId, limit: 20, ...(extra as Record<string, unknown>) });
    created.memberships.push(membership[name]!);
  }
}, 240_000);

afterAll(async () => {
  if (saved) {
    await asAdmin('mutation($id:UUID!, $data:DeadlinePolicyUpdateInput!){ updateDeadlinePolicy(id:$id, data:$data){ id } }', {
      id: saved.policyId,
      data: { workingHours: saved.workingHours, warnAtPercent: saved.warnAtPercent },
    });
    await asAdmin('mutation($id:UUID!, $data:WorkingCalendarUpdateInput!){ updateWorkingCalendar(id:$id, data:$data){ id } }', { id: saved.calendarId, data: saved.calendar });
  }
  for (const [plural, ids] of [['teamMemberships', created.memberships], ['caseRoutings', created.rules], ['teams', created.teams]] as const) {
    if (ids.length) await asAdmin(`mutation($ids:[UUID!]){ destroy${plural[0]!.toUpperCase()}${plural.slice(1)}(filter:{ id: { in: $ids } }){ id } }`, { ids });
  }
  if (adminToken) await removeTestUsers(adminToken);
});

const seconds = (c: StoredCase) => (Date.parse(c.dueAt!) - Date.parse(c.openedAt)) / 1000;

describe('Case routing (spec 5.7, B7)', () => {
  // These tests run the scan by hand: keep clear of the scheduled one.
  beforeEach(() => clearOfSchedule(30_000), SCHEDULE_HOOK_TIMEOUT);

  it('routes new Cases in turn within the Team, skipping a full member and an unavailable one, due by the policy from openedAt', async () => {
    const owners: (string | null)[] = [];
    for (let i = 0; i < 3; i++) {
      const c = await routed(await newCase());
      owners.push(c.ownerId);
      expect(seconds(c)).toBeCloseTo(TEST_HOURS * 3600, 0);
    }
    expect(owners).toEqual([a.memberId, b.memberId, a.memberId]);
  }, 90_000);

  it('a Case created with an owner keeps it; its deadline is the policy\'s, whatever the creator sent', async () => {
    const id = await newCase({ ownerId: b.memberId, dueAt: '2099-01-01T00:00:00.000Z' });
    const c = await waitFor('the policy deadline', async () => {
      const found = await read(id);
      return found.dueAt && !found.dueAt.startsWith('2099') ? found : undefined;
    });
    expect(c.ownerId).toBe(b.memberId);
    expect(seconds(c)).toBeCloseTo(TEST_HOURS * 3600, 0);
  }, 60_000);

  it('nobody free: the Case stays unassigned and the Team lead gets a Task', async () => {
    for (const name of ['a', 'b']) await asAdmin('mutation($id:UUID!){ updateTeamMembership(id:$id, data:{ available: false }){ id } }', { id: membership[name] });
    try {
      const id = await newCase();
      const c = await routed(id);
      expect(c.ownerId).toBeNull();
      const tasks = await waitFor('the Team lead Task', async () => ((await tasksFor(id)).length ? tasksFor(id) : undefined));
      expect(tasks).toEqual([{ title: `Phiếu chưa được phân công: Queue ${run}`, assigneeId: teamLead.memberId, createdByWorkflow: true }]);
    } finally {
      for (const name of ['a', 'b']) await asAdmin('mutation($id:UUID!){ updateTeamMembership(id:$id, data:{ available: true }){ id } }', { id: membership[name] });
    }
  }, 60_000);

  it('a new Case its routing run missed gets its deadline and an owner from the next scheduled scan', async () => {
    // Routing skips a Case created Closed; reopened, it is a Case no run handled.
    const id = await newCase({ status: 'CLOSED', createdAt: new Date(Date.now() - 600_000).toISOString() });
    await sleep(5_000);
    await asAdmin('mutation($id:UUID!){ updateCase(id:$id, data:{ status: OPEN }){ id } }', { id });
    expect(await read(id)).toMatchObject({ ownerId: null, dueAt: null });

    await runScan();

    const c = await read(id);
    expect([a.memberId, b.memberId]).toContain(c.ownerId);
    expect(seconds(c)).toBeCloseTo(TEST_HOURS * 3600, 0);
  }, 60_000);

  it('staff cannot change the deadline or its flags', async () => {
    const id = await newCase({ ownerId: a.memberId });
    await routed(id);
    for (const data of [{ dueAt: '2099-01-01T00:00:00.000Z' }, { overdue: true }, { warned: true }]) {
      const answer = await twentyGraphql('graphql', a.token, 'mutation($id:UUID!, $data:CaseUpdateInput!){ updateCase(id:$id, data:$data){ id } }', { id, data });
      expect(answer.errors?.[0]?.message, JSON.stringify(data)).toMatch(/permission/i);
    }
  }, 60_000);
});

describe('Case deadlines (spec 5.7, B7)', () => {
  // The whole deadline, 72 seconds, has to pass between two scheduled scans.
  beforeEach(() => clearOfSchedule(100_000), SCHEDULE_HOOK_TIMEOUT);

  it('warns the owner at 80% of the time, then at the deadline marks it overdue and tasks the Team lead, once each; a closed Case gets nothing', async () => {
    const openId = await newCase({ ownerId: a.memberId });
    const open = await routed(openId);
    const closedId = await newCase({ ownerId: a.memberId });
    await routed(closedId);
    await asAdmin('mutation($id:UUID!, $at:DateTime){ updateCase(id:$id, data:{ status: CLOSED, closedAt: $at }){ id } }', { id: closedId, at: new Date().toISOString() });

    // 80% of 72 working seconds from opening.
    await until(new Date(Date.parse(open.openedAt) + 0.8 * TEST_HOURS * 3_600_000).toISOString());
    await runScan();
    expect(await read(openId)).toMatchObject({ warned: true, overdue: false });
    expect(await tasksFor(openId)).toEqual([{ title: `Phiếu sắp đến hạn: Queue ${run}`, assigneeId: a.memberId, createdByWorkflow: true }]);

    await until(open.dueAt!);
    await runScan();
    await runScan();
    expect(await read(openId)).toMatchObject({ overdue: true, ownerId: a.memberId });
    expect((await tasksFor(openId)).sort((x, y) => x.title.localeCompare(y.title))).toEqual([
      { title: `Phiếu quá hạn: Queue ${run}`, assigneeId: teamLead.memberId, createdByWorkflow: true },
      { title: `Phiếu sắp đến hạn: Queue ${run}`, assigneeId: a.memberId, createdByWorkflow: true },
    ]);

    expect(await read(closedId)).toMatchObject({ overdue: false, warned: false });
    expect(await tasksFor(closedId)).toEqual([]);
  }, 150_000);
});
