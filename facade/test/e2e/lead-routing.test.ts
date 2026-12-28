// Lead routing (Phase 1a spec 5.1, acceptance B1), against the running stack: the App's
// route-new-lead function assigns each new Lead in a few seconds. The test owns its Teams, rule and
// members; its rule matches only its own Leads (a province no other test uses) and comes first.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inject } from 'vitest';
import { createTestUser, removeTestUsers, signInAsAdmin, type TestUser, twentyGraphql } from './twenty-users.js';

const asAdmin = async (query: string, variables: Record<string, unknown> = {}) => {
  const { data, errors } = await twentyGraphql('graphql', inject('twenty').adminKey, query, variables);
  if (errors?.length) throw new Error(errors[0]!.message);
  return data;
};
const create = async (singular: string, data: Record<string, unknown>): Promise<string> =>
  (await asAdmin(`mutation($data:${singular}CreateInput!){ create${singular}(data:$data){ id } }`, { data }))[`create${singular}`].id;
const update = (singular: string, id: string, data: Record<string, unknown>) =>
  asAdmin(`mutation($id:UUID!,$data:${singular}UpdateInput!){ update${singular}(id:$id, data:$data){ id } }`, { id, data });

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

// Ca Mau: no other test's Person is there.
const PROVINCE = 'CA_MAU';
const run = randomUUID().slice(0, 8);
let personId: string;
let manager: TestUser;
const officers: TestUser[] = [];
const created = { teams: [] as string[], rules: [] as string[], memberships: [] as string[] };

const opportunity = (id: string) =>
  asAdmin('query($id:UUID!){ opportunities(filter:{ id: { eq: $id } }){ edges { node { ownerId firstContactDueAt nextActionAt firstAssignedAt firstContactResult } } } }', { id }).then(
    (d) => d.opportunities.edges[0].node as { ownerId: string | null; firstContactDueAt: string | null; nextActionAt: string | null; firstAssignedAt: string | null; firstContactResult: string | null },
  );

/** Creates a Lead as the facade does, New with no owner, and waits until routing has run. */
async function newLead(over: Record<string, unknown> = {}): Promise<string> {
  const id = await create('Opportunity', { name: `Routing ${run}`, stage: 'NEW', productType: 'CARD', source: 'PARTNER', pointOfContactId: personId, ...over });
  return id;
}
const routedOwner = (id: string) => waitFor(`Lead ${id} to be routed`, async () => (await opportunity(id)).ownerId ?? undefined);

async function membership(teamId: string, user: TestUser, over: Record<string, unknown> = {}) {
  const id = await create('TeamMembership', { name: `Routing ${run}`, teamId, memberId: user.memberId, limit: 30, available: true, ...over });
  created.memberships.push(id);
  return id;
}

const tasksFor = (opportunityId: string) =>
  asAdmin('query($id:UUID!){ taskTargets(filter:{ targetOpportunityId: { eq: $id } }){ edges { node { task { title createdByWorkflow assigneeId } } } } }', { id: opportunityId }).then(
    (d) => d.taskTargets.edges.map((e: any) => e.node.task) as { title: string; createdByWorkflow: boolean; assigneeId: string }[],
  );

let teamId: string;
let ruleId: string;
let adminToken: string;

beforeAll(async () => {
  adminToken = await signInAsAdmin();
  manager = await createTestUser(adminToken, 'Manager');
  for (let i = 0; i < 6; i++) officers.push(await createTestUser(adminToken, 'Sales'));
  personId = await create('Person', { name: { firstName: 'Routing', lastName: run }, province: PROVINCE });
  teamId = await create('Team', { name: `Routing ${run}`, kind: 'SALES', leadId: manager.memberId });
  created.teams.push(teamId);
  ruleId = await create('RoutingRule', { name: `Routing ${run}`, priority: -1, productType: 'CARD', source: 'PARTNER', province: PROVINCE, teamId, active: true });
  created.rules.push(ruleId);
}, 180_000);

afterAll(async () => {
  for (const [plural, ids] of [['teamMemberships', created.memberships], ['routingRules', created.rules], ['teams', created.teams]] as const) {
    if (ids.length) await asAdmin(`mutation($ids:[UUID!]){ destroy${plural[0]!.toUpperCase()}${plural.slice(1)}(filter:{ id: { in: $ids } }){ id } }`, { ids });
  }
  if (adminToken) await removeTestUsers(adminToken);
});

describe('Lead routing (spec 5.1, B1)', () => {
  it('spreads ten Leads in turn over the available members under their limit, skipping a full and an unavailable member', async () => {
    const [a, b, c, full, away] = officers as [TestUser, TestUser, TestUser, TestUser, TestUser];
    // In this order, so the turn starts with a: nobody has had a Lead yet, so the oldest membership goes first.
    await membership(teamId, a);
    await membership(teamId, full, { limit: 1 });
    await membership(teamId, b);
    await membership(teamId, away, { available: false });
    await membership(teamId, c);
    // full already holds one open Lead, its limit.
    await create('Opportunity', { name: `Routing ${run} held`, stage: 'CONTACTED', ownerId: full.memberId });

    const owners: string[] = [];
    for (let i = 0; i < 10; i++) owners.push(await routedOwner(await newLead()));

    const name = new Map([[a.memberId, 'a'], [b.memberId, 'b'], [c.memberId, 'c'], [full.memberId, 'full'], [away.memberId, 'away']]);
    expect(owners.map((o) => name.get(o))).toEqual(['a', 'b', 'c', 'a', 'b', 'c', 'a', 'b', 'c', 'a']);
  }, 180_000);

  it('sets the first-contact deadline and the next action from the source’s policy, in working hours', async () => {
    const id = await newLead();
    await routedOwner(id);
    const { firstContactDueAt, nextActionAt, firstAssignedAt, firstContactResult } = await opportunity(id);

    // Partner: 4 working hours (placeholder). Always later than now, and the same for both.
    expect(firstContactDueAt).not.toBeNull();
    expect(Date.parse(firstContactDueAt!)).toBeGreaterThan(Date.now() + 60 * 60 * 1000 - 5_000);
    expect(nextActionAt).toBe(firstContactDueAt);
    expect(firstContactResult).toBe('WAITING');
    expect(Math.abs(Date.parse(firstAssignedAt!) - Date.now())).toBeLessThan(60_000);
  }, 60_000);

  it('applies a changed rule to the next Lead', async () => {
    const other = officers[5]!;
    const otherTeam = await create('Team', { name: `Routing ${run} other`, kind: 'SALES' });
    created.teams.push(otherTeam);
    await membership(otherTeam, other);
    await update('RoutingRule', ruleId, { teamId: otherTeam });

    expect(await routedOwner(await newLead())).toBe(other.memberId);
    await update('RoutingRule', ruleId, { teamId });
  }, 60_000);

  it('leaves a Lead created with an owner as it is', async () => {
    const owner = officers[2]!.memberId;
    const id = await newLead({ ownerId: owner });
    await sleep(5_000);

    expect((await opportunity(id)).ownerId).toBe(owner);
    expect(await tasksFor(id)).toEqual([]);
  }, 30_000);

  it('tasks the Team lead when nobody in the Team is free, and leaves the Lead unassigned', async () => {
    for (const id of created.memberships) await update('TeamMembership', id, { available: false });
    const id = await newLead();

    const tasks = await waitFor('the Team lead’s Task', async () => ((await tasksFor(id)).length ? tasksFor(id) : undefined));
    expect(tasks).toEqual([{ title: `Khách tiềm năng chưa được phân công: Routing ${run}`, createdByWorkflow: true, assigneeId: manager.memberId }]);
    expect((await opportunity(id)).ownerId).toBeNull();
    for (const mid of created.memberships) await update('TeamMembership', mid, { available: true });
  }, 60_000);

  it('tasks every Manager when no rule matches, and leaves the Lead unassigned', async () => {
    // No product type: no rule matches, the placeholders included.
    const id = await newLead({ productType: null });

    const tasks = await waitFor('the Managers’ Tasks', async () => {
      const found = await tasksFor(id);
      return found.some((t) => t.assigneeId === manager.memberId) ? found : undefined;
    });
    expect(tasks.every((t) => t.title === `Khách tiềm năng chưa được phân công: Routing ${run}` && t.createdByWorkflow)).toBe(true);
    expect((await opportunity(id)).ownerId).toBeNull();
  }, 60_000);
});
