// Missed first contact (Phase 1a spec 5.2, acceptance B2), against the running stack. Instead of
// waiting for the 5-minute schedule, the test sets a deadline in the past and runs the App's
// missed-first-contact function on demand, as an admin can. The working-hours arithmetic itself is
// unit-tested (twenty-app/test/working-hours.test.ts).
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

const run = randomUUID().slice(0, 8);
const PROVINCE = 'BAC_NINH';
const PAST = '2026-01-05T03:00:00.000Z';
let adminToken: string;
let lead: TestUser;
let a: TestUser;
let b: TestUser;
let personId: string;
const created = { teams: [] as string[], rules: [] as string[], memberships: [] as string[] };

/** Runs the scheduled scan now, as the schedule would, and returns its tally. */
async function runScan(): Promise<Record<string, number>> {
  const fns = await twentyGraphql('metadata', adminToken, '{ findManyLogicFunctions { id name } }');
  const fn = fns.data.findManyLogicFunctions.find((f: { name: string }) => f.name === 'missed-first-contact');
  const answer = await twentyGraphql('metadata', adminToken, 'mutation($i:ExecuteOneLogicFunctionInput!){ executeOneLogicFunction(input:$i){ data status error } }', { i: { id: fn.id, payload: {} } });
  const result = answer.data?.executeOneLogicFunction;
  if (answer.errors?.length || result?.status !== 'SUCCESS') throw new Error(`missed-first-contact: ${answer.errors?.[0]?.message ?? JSON.stringify(result?.error)}`);
  return result.data;
}

const read = (id: string) =>
  asAdmin('query($id:UUID!){ opportunities(filter:{ id: { eq: $id } }){ edges { node { ownerId firstContactDueAt nextActionAt reassignedOnce firstContactResult firstAssignedAt } } } }', { id }).then(
    (d) => d.opportunities.edges[0].node as { ownerId: string | null; firstContactDueAt: string | null; nextActionAt: string | null; reassignedOnce: boolean; firstContactResult: string | null; firstAssignedAt: string | null },
  );
const tasksFor = (id: string) =>
  asAdmin('query($id:UUID!){ taskTargets(filter:{ targetOpportunityId: { eq: $id } }){ edges { node { task { title assigneeId createdByWorkflow } } } } }', { id }).then(
    (d) => d.taskTargets.edges.map((e: any) => e.node.task) as { title: string; assigneeId: string; createdByWorkflow: boolean }[],
  );

/** A Lead owned by `owner`, past its deadline; the test's rule routes it to the test Team. */
const missedLead = (owner: TestUser, over: Record<string, unknown> = {}) =>
  create('Opportunity', {
    name: `Missed ${run}`,
    stage: 'NEW',
    productType: 'LOAN',
    source: 'WALK_IN',
    pointOfContactId: personId,
    ownerId: owner.memberId,
    firstContactDueAt: PAST,
    ...over,
  });

beforeAll(async () => {
  adminToken = await signInAsAdmin();
  lead = await createTestUser(adminToken, 'Manager');
  a = await createTestUser(adminToken, 'Sales');
  b = await createTestUser(adminToken, 'Sales');
  personId = await create('Person', { name: { firstName: 'Missed', lastName: run }, province: PROVINCE });
  const teamId = await create('Team', { name: `Missed ${run}`, kind: 'SALES', leadId: lead.memberId });
  created.teams.push(teamId);
  created.rules.push(await create('RoutingRule', { name: `Missed ${run}`, priority: -1, productType: 'LOAN', province: PROVINCE, teamId, active: true }));
  created.memberships.push(await create('TeamMembership', { name: `Missed ${run} a`, teamId, memberId: a.memberId, limit: 30 }));
  created.memberships.push(await create('TeamMembership', { name: `Missed ${run} b`, teamId, memberId: b.memberId, limit: 30 }));
}, 180_000);

afterAll(async () => {
  for (const [plural, ids] of [['teamMemberships', created.memberships], ['routingRules', created.rules], ['teams', created.teams]] as const) {
    if (ids.length) await asAdmin(`mutation($ids:[UUID!]){ destroy${plural[0]!.toUpperCase()}${plural.slice(1)}(filter:{ id: { in: $ids } }){ id } }`, { ids });
  }
  if (adminToken) await removeTestUsers(adminToken);
});

// These tests run the scan by hand: keep clear of the scheduled one.
beforeEach(() => clearOfSchedule(30_000), SCHEDULE_HOOK_TIMEOUT);

describe('missed first contact (spec 5.2, B2)', () => {
  it('first miss: reassigns to the next member of the Team, with a new deadline, and tasks the Team lead', async () => {
    const id = await missedLead(a);

    await runScan();

    const after = await read(id);
    expect(after.ownerId).toBe(b.memberId);
    expect(after.reassignedOnce).toBe(true);
    expect(after.firstContactResult).toBe('LATE');
    expect(Date.parse(after.firstContactDueAt!)).toBeGreaterThan(Date.now());
    expect(after.nextActionAt).toBe(after.firstContactDueAt);
    expect(await tasksFor(id)).toEqual([{ title: `Đã chuyển người phụ trách: Missed ${run}`, assigneeId: lead.memberId, createdByWorkflow: true }]);
  }, 60_000);

  it('second miss: assigns to the Team lead with a Task, and stops counting', async () => {
    const id = await missedLead(b, { reassignedOnce: true });

    await runScan();

    const after = await read(id);
    expect(after.ownerId).toBe(lead.memberId);
    expect(after.firstContactDueAt).toBeNull();
    expect(after.firstContactResult).toBe('LATE');
    expect(await tasksFor(id)).toEqual([{ title: `Quá hạn gọi lần đầu: Missed ${run}`, assigneeId: lead.memberId, createdByWorkflow: true }]);

    await runScan();
    expect((await read(id)).ownerId).toBe(lead.memberId);
    expect(await tasksFor(id)).toHaveLength(1);
  }, 60_000);

  it('leaves alone a Lead whose deadline is cleared (a first contact was recorded) or still ahead', async () => {
    const cleared = await missedLead(a, { firstContactDueAt: null });
    const ahead = await missedLead(a, { firstContactDueAt: new Date(Date.now() + 3_600_000).toISOString() });

    await runScan();

    expect((await read(cleared)).ownerId).toBe(a.memberId);
    expect((await read(ahead)).ownerId).toBe(a.memberId);
    expect(await tasksFor(cleared)).toEqual([]);
  }, 60_000);

  it('a Lead past its stage as a Lead (Qualified and on) is not a missed first contact', async () => {
    const id = await missedLead(a, { stage: 'QUALIFIED' });

    await runScan();

    expect((await read(id)).ownerId).toBe(a.memberId);
  }, 60_000);
});

describe('a new Lead its routing run missed (spec 5.1)', () => {
  const MINUTE = 60_000;
  /** An unowned New Lead no routing run handled: routing skips a Lead created with an owner. */
  async function unrouted(ageMs: number, over: Record<string, unknown> = {}): Promise<string> {
    const id = await missedLead(a, { firstContactDueAt: null, createdAt: new Date(Date.now() - ageMs).toISOString(), ...over });
    await asAdmin('mutation($id:UUID!){ updateOpportunity(id:$id, data:{ ownerId: null }){ id } }', { id });
    return id;
  }

  it('is routed by the next scheduled scan: an owner from its Team and a first-contact deadline', async () => {
    const id = await unrouted(10 * MINUTE);

    await runScan();

    const after = await read(id);
    expect([a.memberId, b.memberId]).toContain(after.ownerId);
    expect(Date.parse(after.firstContactDueAt!)).toBeGreaterThan(Date.now());
    expect(after.reassignedOnce).toBe(false);
    expect(after.firstContactResult).toBe('WAITING');
  }, 60_000);

  it('is left alone while its own run may still come, once it is a day old, or after a call', async () => {
    const fresh = await unrouted(0);
    const old = await unrouted(25 * 60 * MINUTE);
    const called = await unrouted(10 * MINUTE, { failedAttempts: 1 });

    await runScan();

    for (const id of [fresh, old, called]) expect((await read(id)).ownerId).toBeNull();
  }, 60_000);

  it('nobody free: the Team lead gets one Task, not one per scan', async () => {
    const available = (value: boolean) =>
      Promise.all(created.memberships.map((id) => asAdmin('mutation($id:UUID!,$v:Boolean){ updateTeamMembership(id:$id, data:{ available: $v }){ id } }', { id, v: value })));
    await available(false);
    try {
      const id = await unrouted(10 * MINUTE);
      await runScan();
      await runScan();
      expect((await read(id)).ownerId).toBeNull();
      expect(await tasksFor(id)).toEqual([{ title: `Khách tiềm năng chưa được phân công: Missed ${run}`, assigneeId: lead.memberId, createdByWorkflow: true }]);
    } finally {
      await available(true);
    }
  }, 60_000);
});
