// Funded by import (Phase 1b spec 5.7, ADR 0020; acceptance C10), against the running stack. Accounts
// arrive through the facade, as the pipeline sends them. The matching rules are unit-tested
// (twenty-app/test/funded-match.test.ts).
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { call } from './facade.js';
import { clearOfSchedule, SCHEDULE_HOOK_TIMEOUT } from './schedule.js';
import { createTestUser, removeTestUsers, signInAsAdmin, type TestUser, twentyGraphql } from './twenty-users.js';

const asAdmin = async (query: string, variables: Record<string, unknown> = {}) => {
  const { data, errors } = await twentyGraphql('graphql', inject('twenty').adminKey, query, variables);
  if (errors?.length) throw new Error(errors[0]!.message);
  return data;
};
const run = randomUUID().slice(0, 8);
let adminToken: string;
let manager: TestUser;
let officer: TestUser;
let teamId: string;
let ruleId: string;

const customer = async (): Promise<{ cif: string; personId: string }> => {
  const cif = `CIF-${randomUUID().slice(0, 8)}`;
  const res = await call('etl', 'PUT', `/v1/people/${cif}`, { body: { fullName: 'Lê Thị Funded', phone: `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}` } });
  expect(res.status).toBe(201);
  return { cif, personId: res.body.personId };
};
const day = (offset = 0) => new Date(Date.now() + 7 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);
const accountRow = (cif: string, over: Record<string, unknown> = {}) => ({
  accountNo: `LN-${randomUUID().slice(0, 12)}`, holderExternalId: cif, productType: 'LOAN', productName: 'Vay tín chấp', status: 'ACTIVE',
  limitOrPrincipal: 50_000_000, outstandingBalance: 50_000_000, nextDueDate: day(30), daysPastDue: 0, openedDate: day(), ...over,
});
const arrive = async (...rows: ReturnType<typeof accountRow>[]) => {
  const res = await call('etl', 'POST', '/v1/financial-accounts:batch', { body: { batchId: `funded-${randomUUID()}`, records: rows } });
  expect(res.body).toMatchObject({ created: rows.length, rejected: 0 });
  const { financialAccounts } = await asAdmin('query($n:[String]){ financialAccounts(filter:{ accountNo: { in: $n } }){ edges { node { id accountNo } } } }', { n: rows.map((r) => r.accountNo) });
  return rows.map((r) => financialAccounts.edges.find((e: any) => e.node.accountNo === r.accountNo).node.id as string);
};
const newDeal = async (personId: string, over: Record<string, unknown> = {}): Promise<string> =>
  (await asAdmin('mutation($data:OpportunityCreateInput!){ createOpportunity(data:$data){ id } }', {
    data: { name: `Funded ${run}`, stage: 'APPROVED', productType: 'LOAN', amount: { amountMicros: 50_000_000_000_000, currencyCode: 'VND' }, ownerId: officer.memberId, pointOfContactId: personId, source: 'PARTNER', ...over },
  })).createOpportunity.id;
const read = async (id: string) =>
  (await asAdmin('query($id:UUID!){ opportunities(filter:{ id: { eq: $id } }){ edges { node { stage financialAccountId fundingReviewAsked } } } }', { id })).opportunities.edges[0].node;
/** An Approved deal here was created so, with no time for it: only the move to Funded is known. */
const reachedAt = async (id: string) =>
  (await asAdmin('query($id:UUID!){ opportunities(filter:{ id: { eq: $id } }){ edges { node { approvedAt fundedAt } } } }', { id })).opportunities.edges[0].node;
const targetsOf = async (kind: 'task' | 'note', ids: string[]) =>
  (await asAdmin(`query($ids:[UUID!]){ ${kind}Targets(filter:{ targetOpportunityId: { in: $ids } }){ edges { node { ${kind} { title ${kind === 'task' ? 'assigneeId' : ''} } } } } }`, { ids }))[`${kind}Targets`].edges.map((e: any) => e.node[kind]);

const post = async (who: TestUser | null, path: string, body: Record<string, unknown>) => {
  const { url } = inject('twenty');
  const res = await fetch(`${url}/s/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: url, ...(who ? { authorization: `Bearer ${who.token}` } : {}) },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
};
const move = (who: TestUser | null, opportunityId: string, stage: string, more: Record<string, unknown> = {}) => post(who, 'move-stage', { opportunityId, stage, ...more });

async function runScan(): Promise<void> {
  const fns = await twentyGraphql('metadata', adminToken, '{ findManyLogicFunctions { id name } }');
  const fn = fns.data.findManyLogicFunctions.find((f: { name: string }) => f.name === 'funded-scan');
  const answer = await twentyGraphql('metadata', adminToken, 'mutation($i:ExecuteOneLogicFunctionInput!){ executeOneLogicFunction(input:$i){ status error data } }', { i: { id: fn.id, payload: {} } });
  expect(answer.data?.executeOneLogicFunction?.status, JSON.stringify(answer)).toBe('SUCCESS');
  expect(answer.data.executeOneLogicFunction.data).not.toHaveProperty('failed');
}

beforeAll(async () => {
  adminToken = await signInAsAdmin();
  manager = await createTestUser(adminToken, 'Manager');
  officer = await createTestUser(adminToken, 'Sales');
  // Partner loans belong to this file's Team, so its lead is the one asked.
  teamId = (await asAdmin('mutation($data:TeamCreateInput!){ createTeam(data:$data){ id } }', { data: { name: `Funded ${run}`, kind: 'SALES', leadId: manager.memberId } })).createTeam.id;
  ruleId = (await asAdmin('mutation($data:RoutingRuleCreateInput!){ createRoutingRule(data:$data){ id } }', { data: { name: `Funded ${run}`, priority: -1000, active: true, teamId, productType: 'LOAN', source: 'PARTNER' } })).createRoutingRule.id;
}, 120_000);

afterAll(async () => {
  if (ruleId) await asAdmin('mutation($id:UUID!){ destroyRoutingRule(id:$id){ id } }', { id: ruleId });
  if (teamId) await asAdmin('mutation($id:UUID!){ destroyTeam(id:$id){ id } }', { id: teamId });
  if (adminToken) await removeTestUsers(adminToken);
}, 60_000);

// These tests run the scan by hand: keep clear of the scheduled one.
beforeEach(() => clearOfSchedule(30_000), SCHEDULE_HOOK_TIMEOUT);

describe('the scan (C10)', () => {
  it('one new account moves its deal to Funded, linked and noted, with no Task', async () => {
    const { cif, personId } = await customer();
    const deal = await newDeal(personId);
    const [account] = await arrive(accountRow(cif));
    await runScan();
    expect(await read(deal)).toEqual({ stage: 'FUNDED', financialAccountId: account, fundingReviewAsked: false });
    expect(await reachedAt(deal)).toEqual({ approvedAt: null, fundedAt: expect.any(String) });
    expect((await targetsOf('note', [deal])).map((n: any) => n.title)).toEqual(['Giai đoạn: Đã duyệt → Đã giải ngân']);
    expect(await targetsOf('task', [deal])).toEqual([]);
  }, 60_000);

  it('two matching deals give one Task to a manager and no move, however often it runs', async () => {
    const { cif, personId } = await customer();
    const deals = [await newDeal(personId), await newDeal(personId, { stage: 'APPLICATION' })];
    const [account] = await arrive(accountRow(cif));
    await runScan();
    await runScan();
    for (const id of deals) expect(await read(id)).toMatchObject({ financialAccountId: null, fundingReviewAsked: true });
    expect((await read(deals[0]!)).stage).toBe('APPROVED');
    expect(await targetsOf('task', deals)).toEqual([{ title: `Chọn tài khoản cho cơ hội: Funded ${run}`, assigneeId: manager.memberId }]);

    // The manager chooses; what is left over is no longer in question.
    expect((await move(manager, deals[1]!, 'FUNDED', { financialAccountId: account })).status).toBe(200);
    await runScan();
    expect(await read(deals[1]!)).toEqual({ stage: 'FUNDED', financialAccountId: account, fundingReviewAsked: false });
    expect(await read(deals[0]!)).toEqual({ stage: 'APPROVED', financialAccountId: null, fundingReviewAsked: false });
    expect(await targetsOf('task', deals)).toHaveLength(1);
  }, 90_000);

  it('leaves alone a deal too early, one closed, and an account opened before the deal or of another product', async () => {
    const early = await customer();
    const old = await customer();
    const card = await customer();
    const deals = [
      await newDeal(early.personId, { stage: 'QUALIFIED' }),
      await newDeal(early.personId, { stage: 'LOST', lostReason: 'OTHER' }),
      await newDeal(old.personId),
      await newDeal(card.personId),
    ];
    await arrive(accountRow(early.cif), accountRow(old.cif, { openedDate: day(-1) }), accountRow(card.cif, { productType: 'CARD' }));
    await runScan();
    const after = await Promise.all(deals.map(read));
    expect(after.map((d) => d.stage)).toEqual(['QUALIFIED', 'LOST', 'APPROVED', 'APPROVED']);
    expect(after.every((d) => !d.financialAccountId)).toBe(true);
    expect(await targetsOf('task', deals)).toEqual([]);
  }, 60_000);

  it('does not fund again a deal a manager moved back; its account can go to another deal', async () => {
    const { cif, personId } = await customer();
    const wrong = await newDeal(personId);
    const [account] = await arrive(accountRow(cif));
    await runScan();
    expect((await move(manager, wrong, 'APPROVED')).status).toBe(200);
    const right = await newDeal(personId);
    await runScan();
    expect((await read(wrong)).stage).toBe('APPROVED');
    expect((await move(manager, right, 'FUNDED', { financialAccountId: account })).status).toBe(200);
    expect(await read(right)).toMatchObject({ stage: 'FUNDED', financialAccountId: account });
    expect((await read(wrong)).financialAccountId).toBeNull();
  }, 90_000);
});

describe('Funded in Move stage (C10)', () => {
  it('is for managers only, in the form and in the route', async () => {
    const { cif, personId } = await customer();
    const deal = await newDeal(personId);
    const [account] = await arrive(accountRow(cif, { openedDate: day(-3) }));
    expect((await post(officer, 'funding-options', { opportunityId: deal })).body).toEqual({ mayFund: false, accounts: [] });
    expect((await move(officer, deal, 'FUNDED', { financialAccountId: account })).status).toBe(403);
    expect((await move(null, deal, 'FUNDED', { financialAccountId: account })).status).toBe(403);
    expect((await read(deal)).stage).toBe('APPROVED');

    const options = await post(manager, 'funding-options', { opportunityId: deal });
    expect(options.body).toMatchObject({ mayFund: true, accounts: [{ id: account, productType: 'LOAN', productName: 'Vay tín chấp' }] });
    // Opened before the deal was entered: the scan leaves it, a manager may still choose it.
    expect(await move(manager, deal, 'FUNDED', { financialAccountId: account })).toEqual({ status: 200, body: { stage: 'FUNDED' } });
    expect((await reachedAt(deal)).fundedAt).not.toBeNull();
    expect((await post(manager, 'funding-options', { opportunityId: deal })).body.accounts).toEqual([]);
  }, 60_000);

  it('needs a free account of that Person and product', async () => {
    const mine = await customer();
    const other = await customer();
    const deal = await newDeal(mine.personId);
    const [card] = await arrive(accountRow(mine.cif, { productType: 'CARD' }));
    const [stranger] = await arrive(accountRow(other.cif));
    const [taken] = await arrive(accountRow(mine.cif, { openedDate: day(-9) }));
    const first = await newDeal(mine.personId, { stage: 'QUALIFIED' });
    expect((await move(manager, first, 'FUNDED', { financialAccountId: taken })).status).toBe(200);
    for (const financialAccountId of [undefined, card, stranger, taken]) {
      expect(await move(manager, deal, 'FUNDED', { financialAccountId })).toMatchObject({ status: 422, body: { missing: ['financialAccountId'] } });
    }
    expect(await read(deal)).toMatchObject({ stage: 'APPROVED', financialAccountId: null });
  }, 60_000);

  it('staff cannot write the account themselves', async () => {
    const { cif, personId } = await customer();
    const deal = await newDeal(personId, { stage: 'QUALIFIED' });
    const [account] = await arrive(accountRow(cif));
    for (const who of [officer, manager]) {
      const answer = await twentyGraphql('graphql', who.token, 'mutation($id:UUID!, $a:UUID){ updateOpportunity(id:$id, data:{ financialAccountId: $a }){ id } }', { id: deal, a: account });
      expect(answer.errors?.[0]?.message, who.role).toMatch(/permission/i);
    }
  });
});
