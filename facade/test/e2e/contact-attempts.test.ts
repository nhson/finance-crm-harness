// Contact attempts and the Call list (Phase 1a spec 5.3, acceptance B4), against the running stack.
// A Sales user records each attempt, as on screen; the App's record-outcome function applies the
// outcome within seconds.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inject } from 'vitest';
import { createTestUser, removeTestUsers, signInAsAdmin, type TestUser, twentyGraphql } from './twenty-users.js';

const asAdmin = async (query: string, variables: Record<string, unknown> = {}) => {
  const { data, errors } = await twentyGraphql('graphql', inject('twenty').adminKey, query, variables);
  if (errors?.length) throw new Error(errors[0]!.message);
  return data;
};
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

const run = randomUUID().slice(0, 8);
let adminToken: string;
let officer: TestUser;

type Deal = { stage: string; failedAttempts: number; nextActionAt: string | null; firstContactDueAt: string | null; lostReason: string | null };
const read = async (id: string): Promise<Deal> =>
  (await asAdmin('query($id:UUID!){ opportunities(filter:{ id: { eq: $id } }){ edges { node { stage failedAttempts nextActionAt firstContactDueAt lostReason } } } }', { id }))
    .opportunities.edges[0].node;

/** A Lead the officer owns, with a first-contact deadline still running. */
const newLead = async (over: Record<string, unknown> = {}) =>
  (
    await asAdmin('mutation($data:OpportunityCreateInput!){ createOpportunity(data:$data){ id } }', {
      data: { name: `Attempts ${run}`, stage: 'NEW', ownerId: officer.memberId, firstContactDueAt: new Date(Date.now() + 3_600_000).toISOString(), ...over },
    })
  ).createOpportunity.id as string;

/** The officer records an attempt, then waits until the App has applied it (it renames the attempt). */
async function record(opportunityId: string, outcome: string, callbackAt?: string) {
  const answer = await twentyGraphql('graphql', officer.token, 'mutation($data:ContactAttemptCreateInput!){ createContactAttempt(data:$data){ id } }', {
    data: { opportunityId, outcome, ...(callbackAt ? { callbackAt } : {}) },
  });
  if (answer.errors?.length) throw new Error(answer.errors[0]!.message);
  const id = answer.data.createContactAttempt.id;
  return waitFor(`attempt ${id} to be applied`, async () => {
    const node = (await asAdmin('query($id:UUID!){ contactAttempts(filter:{ id: { eq: $id } }){ edges { node { name agentId } } } }', { id })).contactAttempts.edges[0].node;
    return node.name ? node : undefined;
  });
}

const tasksFor = async (id: string) =>
  (await asAdmin('query($id:UUID!){ taskTargets(filter:{ targetOpportunityId: { eq: $id } }){ edges { node { task { title dueAt assigneeId createdByWorkflow } } } } }', { id })).taskTargets.edges.map(
    (e: any) => e.node.task,
  );

beforeAll(async () => {
  adminToken = await signInAsAdmin();
  officer = await createTestUser(adminToken, 'Sales');
}, 120_000);

afterAll(async () => {
  if (adminToken) await removeTestUsers(adminToken);
});

describe('Contact attempts (spec 5.3, B4)', () => {
  it('No answer counts a failed attempt, clears the deadline and the next action, and names the agent', async () => {
    const id = await newLead({ nextActionAt: new Date().toISOString() });

    const attempt = await record(id, 'NO_ANSWER');

    expect(attempt.agentId).toBe(officer.memberId);
    expect(attempt.name).toMatch(/^Không nghe máy · /);
    expect(await read(id)).toMatchObject({ stage: 'NEW', failedAttempts: 1, nextActionAt: null, firstContactDueAt: null });
  }, 60_000);

  it('Wrong number counts as a failed attempt too', async () => {
    const id = await newLead();
    await record(id, 'WRONG_NUMBER');
    expect(await read(id)).toMatchObject({ failedAttempts: 1, firstContactDueAt: null });
  }, 60_000);

  it('the failed attempt at the limit (3) closes the Lead as Lost, Unreachable', async () => {
    const id = await newLead();
    await record(id, 'NO_ANSWER');
    await record(id, 'WRONG_NUMBER');
    expect((await read(id)).stage).toBe('NEW');
    await record(id, 'NO_ANSWER');
    expect(await read(id)).toMatchObject({ stage: 'LOST', lostReason: 'UNREACHABLE', failedAttempts: 3 });
  }, 90_000);

  it('Call back: Contacted, next action at the callback time, and a Task for the owner due then', async () => {
    const id = await newLead();
    const callbackAt = new Date(Date.now() + 2 * 3_600_000).toISOString();

    await record(id, 'CALL_BACK', callbackAt);

    expect(await read(id)).toMatchObject({ stage: 'CONTACTED', nextActionAt: callbackAt, firstContactDueAt: null });
    expect(await tasksFor(id)).toEqual([{ title: `Gọi lại: Attempts ${run}`, dueAt: callbackAt, assigneeId: officer.memberId, createdByWorkflow: true }]);
  }, 60_000);

  it('Not interested closes the Lead as Lost, Not interested', async () => {
    const id = await newLead();
    await record(id, 'NOT_INTERESTED');
    expect(await read(id)).toMatchObject({ stage: 'LOST', lostReason: 'NOT_INTERESTED' });
  }, 60_000);

  it('Qualified: Contacted, and a Task to move it on with Move stage', async () => {
    const id = await newLead();
    await record(id, 'QUALIFIED');
    expect((await read(id)).stage).toBe('CONTACTED');
    expect((await tasksFor(id)).map((t: { title: string }) => t.title)).toEqual([`Chuyển sang Đủ điều kiện: Attempts ${run}`]);
  }, 60_000);
});

describe('times and flags for the reports (Phase 1b spec 4.2, 5.8)', () => {
  const FIELDS = 'stage firstAssignedAt firstContactAt firstContactMinutes firstContactResult contactedAt qualifiedAt lostAt lostFromStage';
  const times = async (id: string) => (await asAdmin(`query($id:UUID!){ opportunities(filter:{ id: { eq: $id } }){ edges { node { ${FIELDS} } } } }`, { id })).opportunities.edges[0].node;
  const attemptsOf = async (id: string) =>
    (await asAdmin('query($id:UUID!){ contactAttempts(filter:{ opportunityId: { eq: $id } }, orderBy: [{ createdAt: AscNullsLast }]){ edges { node { attemptedAt reached } } } }', { id })).contactAttempts.edges.map((e: any) => e.node);
  // Two working days before now at most, so the minutes are whole and few.
  const assigned = () => new Date(Date.now() - 3 * 86_400_000).toISOString();

  it('the first attempt sets when, how long it took and In time; the second changes none of it', async () => {
    const id = await newLead({ firstAssignedAt: assigned(), firstContactResult: 'WAITING' });
    await record(id, 'NO_ANSWER');
    const first = await times(id);
    expect(first).toMatchObject({ stage: 'NEW', firstContactResult: 'IN_TIME', contactedAt: null });
    expect(first.firstContactMinutes).toBeGreaterThanOrEqual(0);

    await record(id, 'CALL_BACK', new Date(Date.now() + 3_600_000).toISOString());
    const second = await times(id);
    expect(second).toMatchObject({ stage: 'CONTACTED', firstContactAt: first.firstContactAt, firstContactMinutes: first.firstContactMinutes, firstContactResult: 'IN_TIME' });
    expect(Date.parse(second.contactedAt)).toBeGreaterThan(Date.parse(first.firstContactAt));

    const attempts = await attemptsOf(id);
    expect(attempts.map((a: any) => a.reached)).toEqual([false, true]);
    expect(first.firstContactAt).toBe(attempts[0].attemptedAt);
  }, 90_000);

  it('an attempt after the deadline is Late, and so is one on a Lead already reassigned for missing it', async () => {
    const missed = await newLead({ firstAssignedAt: assigned(), firstContactResult: 'WAITING', firstContactDueAt: new Date(Date.now() - 60_000).toISOString() });
    const reassigned = await newLead({ firstAssignedAt: assigned(), firstContactResult: 'LATE' });
    await Promise.all([record(missed, 'NO_ANSWER'), record(reassigned, 'NO_ANSWER')]);
    expect((await times(missed)).firstContactResult).toBe('LATE');
    expect((await times(reassigned)).firstContactResult).toBe('LATE');
  }, 90_000);

  it('Lost by an outcome or by the failed-attempt limit keeps its time and the stage it was lost from', async () => {
    const refused = await newLead({ stage: 'CONTACTED' });
    const unreachable = await newLead({ failedAttempts: 2 });
    await Promise.all([record(refused, 'NOT_INTERESTED'), record(unreachable, 'NO_ANSWER')]);
    expect(await times(refused)).toMatchObject({ stage: 'LOST', lostFromStage: 'CONTACTED', lostAt: expect.any(String), contactedAt: null });
    expect(await times(unreachable)).toMatchObject({ stage: 'LOST', lostFromStage: 'NEW', lostAt: expect.any(String) });
  }, 90_000);

  it('staff cannot write them', async () => {
    const id = await newLead();
    for (const data of [{ contactedAt: assigned() }, { firstAssignedAt: assigned() }, { firstContactResult: 'IN_TIME' }, { lostFromStage: 'NEW' }]) {
      const { errors } = await twentyGraphql('graphql', officer.token, 'mutation($id:UUID!,$data:OpportunityUpdateInput!){ updateOpportunity(id:$id, data:$data){ id } }', { id, data });
      expect(errors?.length, JSON.stringify(data)).toBeGreaterThan(0);
    }
    const { errors } = await twentyGraphql('graphql', officer.token, 'mutation($data:ContactAttemptCreateInput!){ createContactAttempt(data:$data){ id } }', { data: { opportunityId: id, outcome: 'NO_ANSWER', reached: true } });
    expect(errors?.length).toBeGreaterThan(0);
  }, 60_000);

  it('a Lead given to someone by hand gets its first assignment once; a new owner does not move it', async () => {
    const id = await newLead({ stage: 'CONTACTED', ownerId: null, firstContactDueAt: null });
    const give = (ownerId: string | null) => asAdmin('mutation($id:UUID!,$o:UUID){ updateOpportunity(id:$id, data:{ ownerId: $o }){ id } }', { id, o: ownerId });
    await give(officer.memberId!);
    const first: string = await waitFor('the first assignment', async () => ((await times(id)).firstAssignedAt as string | null) ?? undefined);
    await give(null);
    await give(officer.memberId!);
    await sleep(4_000);
    expect((await times(id)).firstAssignedAt).toBe(first);
  }, 60_000);

  it('a Lead created with an owner is first assigned when it is created', async () => {
    const id = await newLead();
    const at: string = await waitFor('the first assignment', async () => ((await times(id)).firstAssignedAt as string | null) ?? undefined);
    expect(Math.abs(Date.parse(at) - Date.now())).toBeLessThan(30_000);
  }, 60_000);
});

describe('My call list (spec 5.3, B4)', () => {
  it('sorts by next action, soonest first and empty last, then oldest first; a callback Lead comes back up at its time', async () => {
    const later = await newLead({ name: `Call list ${run} later` });
    const soon = await newLead({ name: `Call list ${run} soon` });
    const none = await newLead({ name: `Call list ${run} none` });
    await record(later, 'CALL_BACK', new Date(Date.now() + 3 * 3_600_000).toISOString());
    await record(soon, 'CALL_BACK', new Date(Date.now() + 1 * 3_600_000).toISOString());
    await record(none, 'NO_ANSWER');

    // The view's own order (checked below), read as the officer.
    const answer = await twentyGraphql(
      'graphql',
      officer.token,
      'query($me:UUID!,$name:String){ opportunities(filter:{ ownerId: { eq: $me }, stage: { in: [NEW, CONTACTED] }, name: { like: $name } }, orderBy: [{ nextActionAt: AscNullsLast }, { createdAt: AscNullsFirst }]){ edges { node { id } } } }',
      { me: officer.memberId, name: `Call list ${run}%` },
    );
    expect(answer.data.opportunities.edges.map((e: any) => e.node.id)).toEqual([soon, later, none]);

    const views = await twentyGraphql('metadata', adminToken, '{ getViews { name viewSorts { direction fieldMetadataId } } }');
    const callList = views.data?.getViews?.find((v: { name: string }) => v.name === 'My call list');
    expect(callList?.viewSorts.map((s: { direction: string }) => s.direction)).toEqual(['ASC', 'ASC']);
  }, 120_000);
});
