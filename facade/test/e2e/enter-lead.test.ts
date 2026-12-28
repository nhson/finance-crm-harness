// New Lead by hand and Refer to sales (Phase 1b spec 5.2, 5.4, acceptance C2 and C6), against the
// running stack: staff call the routes their forms call, with their own sign-in.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inject } from 'vitest';
import { call } from './facade.js';
import { createTestUser, removeTestUsers, signInAsAdmin, type TestUser, twentyGraphql } from './twenty-users.js';

const asAdmin = async (query: string, variables: Record<string, unknown> = {}) => {
  const { data, errors } = await twentyGraphql('graphql', inject('twenty').adminKey, query, variables);
  if (errors?.length) throw new Error(errors[0]!.message);
  return data;
};
const create = async (singular: string, data: Record<string, unknown>): Promise<string> =>
  (await asAdmin(`mutation($data:${singular}CreateInput!){ create${singular}(data:$data){ id } }`, { data }))[`create${singular}`].id;

const route = async (who: TestUser | null, method: 'GET' | 'POST', path: string, body?: unknown) => {
  const { url } = inject('twenty');
  const res = await fetch(`${url}/s/${path}`, {
    method,
    headers: { 'content-type': 'application/json', origin: url, ...(who ? { authorization: `Bearer ${who.token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
};

const uniquePhone = () => `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
const requestId = () => randomUUID().replaceAll('-', '');
const form = (over: Record<string, unknown> = {}) => ({ requestId: requestId(), fullName: 'Lê Thị Hoa', phone: uniquePhone(), productType: 'LOAN', source: 'HOTLINE', ...over });
const newLead = (who: TestUser | null, body: unknown) => route(who, 'POST', 'new-lead', body);
const refer = (who: TestUser | null, body: Record<string, unknown>) => route(who, 'POST', 'refer-to-sales', { requestId: requestId(), ...body });

const deal = async (id: string) =>
  (
    await asAdmin(
      'query($id:UUID!){ opportunities(filter:{ id: { eq: $id } }){ edges { node { stage ownerId source productType createdAt firstAssignedAt firstContactResult firstContactDueAt nextActionAt pointOfContactId referredById referralReason amount { amountMicros } note } } } }',
      { id },
    )
  ).opportunities.edges[0].node;
const count = async (plural: string, filter: string) => (await asAdmin(`{ ${plural}(filter: ${filter}) { totalCount } }`))[plural].totalCount as number;
const peopleWithPhone = (phone: string) => count('people', `{ phones: { primaryPhoneNumber: { eq: "${phone.slice(1)}" } } }`);
const person = (phone: string, over: Record<string, unknown> = {}) =>
  create('Person', { name: { firstName: 'Phạm Văn Bình', lastName: '' }, phones: { primaryPhoneNumber: phone.slice(1), primaryPhoneCallingCode: '+84', primaryPhoneCountryCode: 'VN' }, ...over });

async function waitFor<T>(what: string, check: () => Promise<T | null | undefined | false>): Promise<T> {
  const deadline = Date.now() + 30_000;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 500));
  }
}

let adminToken: string;
let officer: TestUser;
let other: TestUser;
let manager: TestUser;
let agent: TestUser;
let newcomer: TestUser;
let teamId: string;
let membershipId: string;
let ruleIds: string[] = [];

beforeAll(async () => {
  adminToken = await signInAsAdmin();
  officer = await createTestUser(adminToken, 'Sales');
  other = await createTestUser(adminToken, 'Sales');
  manager = await createTestUser(adminToken, 'Manager');
  agent = await createTestUser(adminToken, 'Service');
  newcomer = await createTestUser(adminToken, 'Member');
  // This file's own rules come first, so its routed Leads go to `other`.
  teamId = await create('Team', { name: 'Enter lead', kind: 'SALES', leadId: manager.memberId });
  membershipId = await create('TeamMembership', { name: 'Enter lead', teamId, memberId: other.memberId, limit: 50, available: true });
  for (const source of ['WALK_IN', 'REFERRAL']) ruleIds.push(await create('RoutingRule', { name: 'Enter lead', priority: -2, source, teamId, active: true }));
}, 180_000);

afterAll(async () => {
  for (const [name, ids] of [['TeamMemberships', [membershipId]], ['RoutingRules', ruleIds], ['Teams', [teamId]]] as const) {
    if (ids.every(Boolean)) await asAdmin(`mutation($ids:[UUID!]){ destroy${name}(filter:{ id: { in: $ids } }){ id } }`, { ids });
  }
  if (adminToken) await removeTestUsers(adminToken);
});

describe('New lead (spec 5.2, C2)', () => {
  it("is the officer's own, even over their limit, with its first-contact deadline started", async () => {
    const crowded = await create('TeamMembership', { name: 'Enter lead', teamId, memberId: officer.memberId, limit: 0, available: true });
    const answer = await newLead(officer, form({ amount: 30_000_000, note: 'Gọi buổi chiều' }));
    await asAdmin('mutation($id:UUID!){ destroyTeamMembership(id:$id){ id } }', { id: crowded });

    expect(answer).toEqual({ status: 200, body: { outcome: 'created', opportunityId: expect.any(String), routed: false } });
    const lead = await deal(answer.body.opportunityId);
    expect(lead).toMatchObject({ stage: 'NEW', ownerId: officer.memberId, source: 'HOTLINE', productType: 'LOAN', note: 'Gọi buổi chiều', amount: { amountMicros: 30_000_000_000_000 } });
    expect(Date.parse(lead.firstContactDueAt)).toBeGreaterThan(Date.now());
    expect(lead.nextActionAt).toBe(lead.firstContactDueAt);
    expect(lead).toMatchObject({ firstAssignedAt: lead.createdAt, firstContactResult: 'WAITING' });
  });

  it('stays the officer’s when the request names another owner', async () => {
    const answer = await newLead(officer, form({ ownerId: other.memberId }));
    expect((await deal(answer.body.opportunityId)).ownerId).toBe(officer.memberId);
  });

  it('is refused for the same customer and product, naming the owner and creating nothing', async () => {
    const phone = uniquePhone();
    const first = await newLead(officer, form({ phone }));
    const second = await newLead(other, form({ phone, fullName: 'Hoa Lê' }));

    expect(second).toMatchObject({ status: 200, body: { outcome: 'matched', opportunityId: first.body.opportunityId, message: expect.stringMatching(/phụ trách/) } });
    const { pointOfContactId } = await deal(first.body.opportunityId);
    expect(await count('opportunities', `{ pointOfContactId: { eq: "${pointOfContactId}" } }`)).toBe(1);
    expect(await peopleWithPhone(phone)).toBe(1);

    // Another product is another deal, for the same Person.
    const card = await newLead(other, form({ phone, productType: 'CARD' }));
    expect(card.body.outcome).toBe('created');
    expect((await deal(card.body.opportunityId)).pointOfContactId).toBe(pointOfContactId);
  });

  it('is allowed again once the earlier deal is lost', async () => {
    const phone = uniquePhone();
    const first = await newLead(officer, form({ phone }));
    await asAdmin('mutation($id:UUID!){ updateOpportunity(id:$id, data:{ stage: LOST, lostReason: NOT_INTERESTED }){ id } }', { id: first.body.opportunityId });
    expect((await newLead(officer, form({ phone }))).body.outcome).toBe('created');
  });

  it('saved twice from one form is one Lead', async () => {
    const body = form();
    const [a, b] = [await newLead(officer, body), await newLead(officer, body)];
    expect(b.body).toEqual(a.body);
    expect(await peopleWithPhone(body.phone)).toBe(1);
  });

  it("a manager's goes to whom they pick, or is routed", async () => {
    const picked = await newLead(manager, form({ ownerId: officer.memberId }));
    expect(picked.body).toMatchObject({ outcome: 'created', routed: false });
    expect((await deal(picked.body.opportunityId)).ownerId).toBe(officer.memberId);

    const routed = await newLead(manager, form({ source: 'WALK_IN' }));
    expect(routed.body).toMatchObject({ outcome: 'created', routed: true });
    const lead = await waitFor('the Lead to be routed', async () => { const d = await deal(routed.body.opportunityId); return d.ownerId && d; });
    expect(lead.ownerId).toBe(other.memberId);
    expect(lead.firstContactDueAt).not.toBeNull();

    expect((await newLead(manager, form({ ownerId: agent.memberId }))).status).toBe(422);
  });

  it('says which value is wrong, and creates nothing', async () => {
    const answer = await newLead(officer, form({ phone: '12345' }));
    expect(answer).toEqual({ status: 422, body: { error: expect.stringMatching(/Số điện thoại/) } });
    expect((await newLead(officer, form({ requestId: 'x' }))).status).toBe(400);
  });

  it('is refused to service staff, to someone with no role yet and without a sign-in', async () => {
    const phone = uniquePhone();
    expect((await newLead(agent, form({ phone }))).status).toBe(403);
    expect((await newLead(newcomer, form({ phone }))).status).toBe(403);
    expect((await newLead(null, form({ phone }))).status).toBe(403);
    expect(await peopleWithPhone(phone)).toBe(0);
  });

  it('offers owners to managers only', async () => {
    const forManager = (await route(manager, 'GET', 'new-lead-options')).body;
    expect(forManager.mayEnter).toBe(true);
    const ids = forManager.owners.map((o: { id: string }) => o.id);
    expect(ids).toEqual(expect.arrayContaining([officer.memberId, manager.memberId]));
    expect(ids).not.toContain(agent.memberId);
    expect((await route(officer, 'GET', 'new-lead-options')).body).toEqual({ mayEnter: true, owners: [] });
    expect((await route(agent, 'GET', 'new-lead-options')).body).toEqual({ mayEnter: false, owners: [] });
  });
});

describe('Refer to sales (spec 5.4, C6)', () => {
  it('gives sales a routed Lead with the referrer and the reason', async () => {
    const personId = await person(uniquePhone());
    const answer = await refer(agent, { personId, productType: 'CARD', reason: 'Hỏi mở thẻ tín dụng', referredById: officer.memberId });
    expect(answer.body).toMatchObject({ outcome: 'created', routed: true });

    const lead = await waitFor('the referral to be routed', async () => { const d = await deal(answer.body.opportunityId); return d.ownerId && d; });
    // Credited to who is signed in, whatever the request says.
    expect(lead).toMatchObject({ source: 'REFERRAL', productType: 'CARD', pointOfContactId: personId, referredById: agent.memberId, referralReason: 'Hỏi mở thẻ tín dụng', ownerId: other.memberId });
  });

  it('is for the customer on the page, although a relative shares the phone', async () => {
    const phone = uniquePhone();
    await person(phone);
    const personId = await person(phone);
    const answer = await refer(agent, { personId, productType: 'LOAN', reason: 'Vay mua xe' });
    expect((await deal(answer.body.opportunityId)).pointOfContactId).toBe(personId);
    expect(await peopleWithPhone(phone)).toBe(2);
  });

  it('for a deal already open names its owner and creates nothing', async () => {
    const personId = await person(uniquePhone());
    await create('Opportunity', { name: 'Đang mở', stage: 'QUALIFIED', productType: 'LOAN', pointOfContactId: personId, ownerId: officer.memberId });
    const answer = await refer(agent, { personId, productType: 'LOAN', reason: 'Vay thêm' });
    expect(answer.body).toMatchObject({ outcome: 'matched', message: expect.stringMatching(/phụ trách/) });
    expect(await count('opportunities', `{ pointOfContactId: { eq: "${personId}" } }`)).toBe(1);
  });

  it('needs a reason, a phone, and a staff role', async () => {
    const personId = await person(uniquePhone());
    expect((await refer(agent, { personId, productType: 'LOAN', reason: ' ' })).status).toBe(422);
    const noPhone = await create('Person', { name: { firstName: 'Không số', lastName: '' } });
    expect(await refer(agent, { personId: noPhone, productType: 'LOAN', reason: 'Vay' })).toEqual({ status: 422, body: { error: expect.stringMatching(/chưa có số điện thoại/) } });
    expect((await refer(newcomer, { personId, productType: 'LOAN', reason: 'Vay' })).status).toBe(403);
    expect((await refer(null, { personId, productType: 'LOAN', reason: 'Vay' })).status).toBe(403);
    expect((await refer(agent, { personId: randomUUID(), productType: 'LOAN', reason: 'Vay' })).status).toBe(404);
  });

  it('leaves service staff unable to edit deals, and nobody able to rewrite a referral', async () => {
    const id = await create('Opportunity', { name: 'Khoá', stage: 'NEW', ownerId: officer.memberId });
    const edit = (who: TestUser, data: string) => twentyGraphql('graphql', who.token, `mutation($id:UUID!){ updateOpportunity(id:$id, data:{ ${data} }){ id } }`, { id });
    expect((await edit(agent, 'name: "x"')).errors?.[0]?.message).toMatch(/permission/i);
    for (const who of [officer, manager]) {
      expect((await edit(who, 'referralReason: "x"')).errors?.[0]?.message).toMatch(/permission/i);
      expect((await edit(who, `referredById: "${officer.memberId}"`)).errors?.[0]?.message).toMatch(/permission/i);
    }
  });
});

describe('the crm key (spec 6)', () => {
  it('opens POST /v1/leads only', async () => {
    const key = { key: inject('callerKeys').crm! };
    expect((await call(key, 'POST', '/v1/leads', { body: {}, headers: { 'idempotency-key': randomUUID() } })).status).toBe(422);
    expect((await call(key, 'POST', '/v1/cases', { body: {}, headers: { 'idempotency-key': randomUUID() } })).status).toBe(403);
    expect((await call(key, 'PUT', '/v1/people/SCOPE-CRM', { body: {} })).status).toBe(403);
  });
});
