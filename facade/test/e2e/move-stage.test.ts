// Move stage and the stage lock (Phase 1a spec 5.4, acceptance B5 in part and B10), against the
// running stack. A Sales user calls the route the button calls, with their own sign-in.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inject } from 'vitest';
import { createTestUser, removeTestUsers, signInAsAdmin, type TestUser, twentyGraphql } from './twenty-users.js';

const asAdmin = async (query: string, variables: Record<string, unknown> = {}) => {
  const { data, errors } = await twentyGraphql('graphql', inject('twenty').adminKey, query, variables);
  if (errors?.length) throw new Error(errors[0]!.message);
  return data;
};

const run = randomUUID().slice(0, 8);
let adminToken: string;
let officer: TestUser;
let outsider: TestUser;

const move = async (who: TestUser | null, body: Record<string, unknown>) => {
  const { url } = inject('twenty');
  const res = await fetch(`${url}/s/move-stage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: url, ...(who ? { authorization: `Bearer ${who.token}` } : {}) },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
};

const newDeal = async (over: Record<string, unknown> = {}) =>
  (
    await asAdmin('mutation($data:OpportunityCreateInput!){ createOpportunity(data:$data){ id } }', {
      data: { name: `Move ${run}`, stage: 'CONTACTED', ownerId: officer.memberId, ...over },
    })
  ).createOpportunity.id as string;

const read = async (id: string) =>
  (await asAdmin('query($id:UUID!){ opportunities(filter:{ id: { eq: $id } }){ edges { node { stage productType amount { amountMicros currencyCode } lostReason } } } }', { id }))
    .opportunities.edges[0].node;

beforeAll(async () => {
  adminToken = await signInAsAdmin();
  officer = await createTestUser(adminToken, 'Sales');
  outsider = await createTestUser(adminToken, 'Service');
}, 120_000);

afterAll(async () => {
  if (adminToken) await removeTestUsers(adminToken);
});

describe('the stage lock (B10)', () => {
  it('a Sales user cannot write the stage directly', async () => {
    const id = await newDeal();
    const answer = await twentyGraphql('graphql', officer.token, 'mutation($id:UUID!){ updateOpportunity(id:$id, data:{ stage: QUALIFIED }){ id } }', { id });
    expect(answer.errors?.[0]?.message).toMatch(/permission/i);
    expect((await read(id)).stage).toBe('CONTACTED');
  });

  it('but may still edit the deal\'s other fields', async () => {
    const id = await newDeal();
    const answer = await twentyGraphql('graphql', officer.token, 'mutation($id:UUID!){ updateOpportunity(id:$id, data:{ productType: CARD }){ id } }', { id });
    expect(answer.errors).toBeUndefined();
  });
});

describe('Move stage (spec 5.4, B5)', () => {
  it('refuses a move to Qualified without a product type and amount, naming what is missing', async () => {
    const id = await newDeal();
    const answer = await move(officer, { opportunityId: id, stage: 'QUALIFIED' });
    expect(answer.status).toBe(422);
    expect(answer.body.missing).toEqual(['productType', 'amount']);
    expect(answer.body.error).toMatch(/loại sản phẩm và số tiền/);
    expect((await read(id)).stage).toBe('CONTACTED');
  });

  it('moves it once the form sends the missing values, saves them, and notes who moved it', async () => {
    const id = await newDeal();
    const answer = await move(officer, { opportunityId: id, stage: 'QUALIFIED', productType: 'LOAN', amount: 50_000_000 });
    expect(answer).toEqual({ status: 200, body: { stage: 'QUALIFIED' } });
    expect(await read(id)).toMatchObject({ stage: 'QUALIFIED', productType: 'LOAN', amount: { amountMicros: 50_000_000_000_000, currencyCode: 'VND' } });

    const notes = await asAdmin('query($id:UUID!){ noteTargets(filter:{ targetOpportunityId: { eq: $id } }){ edges { node { note { title } } } } }', { id });
    expect(notes.noteTargets.edges.map((e: any) => e.node.note.title)).toEqual(['Giai đoạn: Đã liên hệ → Đủ điều kiện']);
  });

  it('moves a deal that already has what the stage needs without asking', async () => {
    const id = await newDeal({ stage: 'QUALIFIED', productType: 'CARD', amount: { amountMicros: 20_000_000_000_000, currencyCode: 'VND' } });
    expect((await move(officer, { opportunityId: id, stage: 'APPLICATION' })).status).toBe(200);
    expect((await read(id)).stage).toBe('APPLICATION');
  });

  it('keeps when each stage was first reached; a skipped one takes the time of the next (Phase 1b spec 5.8)', async () => {
    const times = async (id: string) =>
      (await asAdmin('query($id:UUID!){ opportunities(filter:{ id: { eq: $id } }){ edges { node { contactedAt qualifiedAt applicationAt approvedAt lostAt lostFromStage } } } }', { id })).opportunities.edges[0].node;
    const id = await newDeal({ stage: 'NEW', productType: 'CARD', amount: { amountMicros: 20_000_000_000_000, currencyCode: 'VND' } });
    const go = async (stage: string, more = {}) => expect((await move(officer, { opportunityId: id, stage, ...more })).status).toBe(200);

    await go('CONTACTED');
    const { contactedAt } = await times(id);
    expect(Math.abs(Date.parse(contactedAt) - Date.now())).toBeLessThan(30_000);
    await go('APPLICATION');
    const skipped = await times(id);
    expect(skipped).toMatchObject({ contactedAt, approvedAt: null, lostAt: null });
    expect(skipped.qualifiedAt).toBe(skipped.applicationAt);
    expect(Date.parse(skipped.applicationAt)).toBeGreaterThan(Date.parse(contactedAt));

    await go('QUALIFIED');
    await go('APPLICATION');
    expect(await times(id)).toEqual(skipped);
    await go('LOST', { lostReason: 'OTHER' });
    expect(await times(id)).toEqual({ ...skipped, lostAt: expect.any(String), lostFromStage: 'APPLICATION' });
  }, 60_000);

  it('Lost needs a reason', async () => {
    const id = await newDeal();
    const refused = await move(officer, { opportunityId: id, stage: 'LOST' });
    expect(refused.status).toBe(422);
    expect(refused.body.missing).toEqual(['lostReason']);

    expect((await move(officer, { opportunityId: id, stage: 'LOST', lostReason: 'NOT_ELIGIBLE' })).status).toBe(200);
    expect(await read(id)).toMatchObject({ stage: 'LOST', lostReason: 'NOT_ELIGIBLE' });
  });

  it('refuses someone who may not work deals, an unknown stage, and a call without a sign-in', async () => {
    const id = await newDeal();
    expect((await move(outsider, { opportunityId: id, stage: 'NEW' })).status).toBe(403);
    expect((await move(officer, { opportunityId: id, stage: 'WON' })).status).toBe(400);
    expect((await move(null, { opportunityId: id, stage: 'NEW' })).status).toBe(403);
    expect((await read(id)).stage).toBe('CONTACTED');
  });
});
