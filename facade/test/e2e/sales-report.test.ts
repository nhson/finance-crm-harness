// The Sales report (Phase 1b spec 5.8, ADR 0021; acceptance C11 and C13), against the running stack.
// Its records are in a month of 2025 that nothing else writes to. Each figure is compared with a
// separate count by Twenty itself. The arithmetic is unit-tested (twenty-app/test/report-figures.test.ts).
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createTestUser, removeTestUsers, signInAsAdmin, type TestUser, twentyGraphql } from './twenty-users.js';

const asAdmin = async (query: string, variables: Record<string, unknown> = {}) => {
  const { data, errors } = await twentyGraphql('graphql', inject('twenty').adminKey, query, variables);
  if (errors?.length) throw new Error(errors[0]!.message);
  return data;
};
const create = async (singular: string, data: Record<string, unknown>): Promise<string> =>
  (await asAdmin(`mutation($data:${singular}CreateInput!){ create${singular}(data:$data){ id } }`, { data }))[`create${singular}`].id;
const count = async (plural: string, filter: string): Promise<number> => (await asAdmin(`{ ${plural}(filter: ${filter}) { totalCount } }`))[plural].totalCount;

const run = randomUUID().slice(0, 8);
const MONTH = { from: '2025-03-01', to: '2025-03-31' };
const SECRET_NAME = `Khách Bí Mật ${run}`;
let adminToken: string;
let manager: TestUser;
let a: TestUser;
let b: TestUser;
let teamId: string;
const memberships: string[] = [];

async function post(who: TestUser | null, path: string, body: unknown) {
  const res = await fetch(`${inject('twenty').url}/s/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(who ? { authorization: `Bearer ${who.token}` } : {}) },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, text, body: JSON.parse(text || 'null') };
}
const report = async (filters: Record<string, unknown> = {}) => {
  const answer = await post(manager, 'sales-report', { ...MONTH, ...filters });
  expect(answer.status, answer.text).toBe(200);
  return answer.body;
};
const on = (day: number, hour = 3) => new Date(Date.UTC(2025, 2, day, hour)).toISOString();

beforeAll(async () => {
  adminToken = await signInAsAdmin();
  manager = await createTestUser(adminToken, 'Manager');
  a = await createTestUser(adminToken, 'Sales');
  b = await createTestUser(adminToken, 'Sales');
  teamId = await create('Team', { name: `Report ${run}`, kind: 'SALES' });
  memberships.push(await create('TeamMembership', { name: `Report ${run}`, teamId, memberId: a.memberId, limit: 30 }));
  const personId = await create('Person', { name: { firstName: SECRET_NAME, lastName: '' }, phones: { primaryPhoneNumber: '912345678', primaryPhoneCallingCode: '+84', primaryPhoneCountryCode: 'VN' } });
  const importId = await create('LeadImport', { fileName: `report-${run}.csv` });

  const called = (day: number, minutes: number, result: string) => ({ firstAssignedAt: on(day), firstContactAt: on(day, 4), firstContactMinutes: minutes, firstContactResult: result });
  const deal = (day: number, owner: TestUser | null, over: Record<string, unknown>) =>
    create('Opportunity', { name: `Vay · ${SECRET_NAME}`, pointOfContactId: personId, createdAt: on(day), ownerId: owner?.memberId ?? null, productType: 'LOAN', source: 'WEB_FORM', ...over });

  const deals = [
    await deal(2, a, { stage: 'FUNDED', ...called(2, 30, 'IN_TIME'), contactedAt: on(2), qualifiedAt: on(3), applicationAt: on(4), approvedAt: on(5), fundedAt: on(6) }),
    await deal(3, a, { stage: 'APPLICATION', source: 'HOTLINE', ...called(3, 50, 'IN_TIME'), contactedAt: on(3), qualifiedAt: on(4), applicationAt: on(5) }),
    await deal(4, a, { stage: 'LOST', ...called(4, 300, 'LATE'), contactedAt: on(4), lostAt: on(5), lostReason: 'NOT_INTERESTED', lostFromStage: 'CONTACTED' }),
    await deal(5, b, { stage: 'LOST', productType: 'CARD', ...called(5, 20, 'IN_TIME'), lostAt: on(6), lostReason: 'UNREACHABLE', lostFromStage: 'NEW' }),
    await deal(6, b, { stage: 'QUALIFIED', productType: 'CARD', source: 'PARTNER', ...called(6, 100, 'LATE'), leadImportId: importId, createdAt: on(4), contactedAt: on(6), qualifiedAt: on(6) }),
  ];
  // The edges of the month in Vietnam: in at 00:00 on the 1st, out a second before and on 1 April.
  await deal(1, a, { stage: 'CONTACTED', createdAt: '2025-02-28T17:00:00.000Z', contactedAt: on(1), firstAssignedAt: on(1) });
  await deal(1, a, { stage: 'CONTACTED', createdAt: '2025-02-28T16:59:59.000Z', contactedAt: on(1), firstAssignedAt: on(1) });
  await deal(1, a, { stage: 'CONTACTED', createdAt: '2025-03-31T17:00:00.000Z', contactedAt: on(1), firstAssignedAt: on(1) });
  const call = (day: number, who: TestUser, opportunityId: string, outcome: string) =>
    create('ContactAttempt', { name: 'x', opportunityId, agentId: who.memberId, outcome, attemptedAt: on(day), reached: ['CALL_BACK', 'QUALIFIED', 'NOT_INTERESTED'].includes(outcome) });
  await call(2, a, deals[0]!, 'NO_ANSWER');
  await call(2, a, deals[0]!, 'QUALIFIED');
  await call(3, a, deals[1]!, 'CALL_BACK');
  await call(5, b, deals[3]!, 'NO_ANSWER');
  await call(6, b, deals[4]!, 'QUALIFIED');
}, 180_000);

afterAll(async () => {
  if (memberships.length) await asAdmin('mutation($ids:[UUID!]){ destroyTeamMemberships(filter:{ id: { in: $ids } }){ id } }', { ids: memberships });
  if (teamId) await asAdmin('mutation($id:UUID!){ destroyTeam(id:$id){ id } }', { id: teamId });
  if (adminToken) await removeTestUsers(adminToken);
});

/** The report against Twenty's own counts, for one set of filters. */
async function compare(filters: Record<string, unknown>, deals: string[], calls: string[]) {
  const r = await report(filters);
  const inMonth = (field: string) => `{ ${field}: { gte: "2025-02-28T17:00:00Z" } }, { ${field}: { lt: "2025-03-31T17:00:00Z" } }`;
  const dealCount = (...more: string[]) => count('opportunities', `{ and: [${[inMonth('createdAt'), ...deals, ...more].join(', ')}] }`);
  const callCount = (...more: string[]) => count('contactAttempts', `{ and: [${[inMonth('attemptedAt'), ...calls, ...more].join(', ')}] }`);

  expect(r.created).toBe(await dealCount());
  for (const [stage, field] of [['CONTACTED', 'contactedAt'], ['QUALIFIED', 'qualifiedAt'], ['APPLICATION', 'applicationAt'], ['APPROVED', 'approvedAt'], ['FUNDED', 'fundedAt']] as const) {
    expect(r.funnel.find((f: any) => f.stage === stage).reached, stage).toBe(await dealCount(`{ ${field}: { is: NOT_NULL } }`));
  }
  expect(r.firstContact.total).toMatchObject({
    assigned: await dealCount('{ firstAssignedAt: { is: NOT_NULL } }'),
    called: await dealCount('{ firstContactAt: { is: NOT_NULL } }'),
    inTime: await dealCount('{ firstContactResult: { eq: IN_TIME } }'),
    late: await dealCount('{ firstContactResult: { eq: LATE } }'),
  });
  expect(r.pool.imported).toBe(await dealCount('{ leadImportId: { is: NOT_NULL } }'));
  expect(r.lost.total).toBe(await dealCount('{ stage: { eq: LOST } }'));
  for (const row of r.lost.rows) {
    for (const stage of r.lost.stages) expect(row.byStage[stage]).toBe(await dealCount('{ stage: { eq: LOST } }', `{ lostReason: { eq: ${row.reason} } }`, `{ lostFromStage: { eq: ${stage} } }`));
  }
  const sum = (field: string) => r.activity.reduce((n: number, row: any) => n + row[field], 0);
  expect(sum('attempts')).toBe(await callCount());
  expect(sum('reached')).toBe(await callCount('{ reached: { eq: true } }'));
  expect(sum('qualified')).toBe(await count('opportunities', `{ and: [${[inMonth('qualifiedAt'), ...deals].join(', ')}] }`));
  return r;
}

describe('the figures (C11)', () => {
  it('equal a separate count with no filter, and count whole days in Vietnam', async () => {
    const r = await compare({}, [], []);
    expect(r.created).toBe(6);
    expect(r.funnel.map((f: any) => f.reached)).toEqual([6, 5, 3, 2, 1, 1]);
    expect(r.firstContact.total).toMatchObject({ medianMinutes: 50, inTimeShare: 60 });
    expect(r.pool).toEqual({ imported: 1, handedOut: 1, medianHours: 48, waiting: 0 });
    expect(r.activity.filter((x: any) => x.officerId === a.memberId)).toEqual([
      { officerId: a.memberId, day: '2025-03-04', attempts: 0, reached: 0, qualified: 1 },
      { officerId: a.memberId, day: '2025-03-03', attempts: 1, reached: 1, qualified: 1 },
      { officerId: a.memberId, day: '2025-03-02', attempts: 2, reached: 1, qualified: 0 },
    ]);
  }, 60_000);

  it('equal a separate count with each filter, and with all of them', async () => {
    const own = (id: string) => [`{ ownerId: { eq: "${id}" } }`];
    const agent = (id: string) => [`{ agentId: { eq: "${id}" } }`];
    expect((await compare({ ownerId: b.memberId }, own(b.memberId!), agent(b.memberId!))).created).toBe(2);
    // The Team has one member, so it counts what that member's own filter does.
    expect((await compare({ teamId }, own(a.memberId!), agent(a.memberId!))).created).toBe(4);
    const about = (field: string, value: string) => [`{ ${field}: { eq: ${value} } }`];
    expect((await compare({ source: 'HOTLINE' }, about('source', 'HOTLINE'), [`{ opportunity: { source: { eq: HOTLINE } } }`])).created).toBe(1);
    expect((await compare({ productType: 'CARD' }, about('productType', 'CARD'), [`{ opportunity: { productType: { eq: CARD } } }`])).created).toBe(2);
    expect((await report({ teamId, ownerId: a.memberId, source: 'WEB_FORM', productType: 'LOAN' })).created).toBe(3);
    // Someone outside the chosen Team: nothing, not everything.
    expect(await report({ teamId, ownerId: b.memberId })).toMatchObject({ created: 0, officers: [], activity: [] });
  }, 90_000);

  it('a period with nothing in it is zeros', async () => {
    expect(await report({ from: '2024-02-01', to: '2024-02-29' })).toMatchObject({ created: 0, lost: { total: 0 }, pool: { imported: 0 }, officers: [] });
  }, 60_000);
});

describe('who may see it, and what it says (C13)', () => {
  it('only a Manager or Admin gets figures or a link; the filters are checked', async () => {
    const agent = await createTestUser(adminToken, 'Service');
    for (const who of [a, agent, null]) {
      expect((await post(who, 'sales-report', MONTH)).status).toBe(403);
      expect((await post(who, 'sales-report-link', { ...MONTH, table: 'funnel' })).status).toBe(403);
    }
    for (const bad of [{ from: '2025-02-30' }, { to: '2026-12-31' }, { from: '' }, { source: 'WEB_FORM } }' }, { ownerId: 'x' }, { productType: 'toString' }]) {
      expect((await post(manager, 'sales-report', { ...MONTH, ...bad })).status, JSON.stringify(bad)).toBe(422);
    }
    expect((await post(manager, 'sales-report-link', { ...MONTH, table: 'people' })).status).toBe(400);
  }, 60_000);

  it("never sends a customer's name or phone", async () => {
    const { text } = await post(manager, 'sales-report', MONTH);
    expect(text).not.toContain('Bí Mật');
    expect(text).not.toContain('912345678');
  }, 60_000);
});

describe('the CSV files (CM-13)', () => {
  const link = async (table: string, filters: Record<string, unknown> = {}): Promise<string> => (await post(manager, 'sales-report-link', { ...MONTH, ...filters, table })).body.path;
  const get = async (path: string) => {
    const res = await fetch(`${inject('twenty').url}${path}`);
    return { status: res.status, headers: res.headers, bytes: Buffer.from(await res.arrayBuffer()) };
  };

  it('hold the table with the filters in force, as UTF-8 that Excel recognises', async () => {
    const funnel = await get(await link('funnel', { ownerId: b.memberId }));
    expect(funnel.status).toBe(200);
    expect(funnel.headers.get('content-type')).toMatch(/text\/csv/);
    expect(funnel.headers.get('content-disposition')).toContain('pheu-ban-hang_2025-03-01_2025-03-31.csv');
    expect([...funnel.bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(funnel.bytes.toString().split('\r\n').slice(0, 3)).toEqual(['\ufeff"Giai đoạn";"Số cơ hội đã đến";"% so với giai đoạn trước";"% so với tổng số"', '"Mới";"2";"";"100"', '"Đã liên hệ";"1";"50";"50"']);
    for (const table of ['first-contact', 'pool', 'lost', 'officers', 'activity']) {
      const file = await get(await link(table));
      expect(file.status, table).toBe(200);
      expect(file.bytes.toString().trim().split('\r\n').length, table).toBeGreaterThan(1);
      expect(file.bytes.toString()).not.toContain('Bí Mật');
    }
  }, 90_000);

  it('are refused to a link that was changed or has expired', async () => {
    const path = await link('funnel', { ownerId: b.memberId });
    const url = new URL(path, 'http://x');
    const everyone = Buffer.from(JSON.stringify({ ...MONTH, table: 'funnel' })).toString('base64url');
    expect((await get(path.replace(url.searchParams.get('q')!, everyone))).status).toBe(403);
    expect((await get(path.replace(/expires=\d+/, `expires=${Date.now() + 3_600_000}`))).status).toBe(403);
    expect(Number(url.searchParams.get('expires')) - Date.now()).toBeLessThanOrEqual(60_000);
    expect((await get('/s/sales-report-file')).status).toBe(403);
  }, 60_000);
});
