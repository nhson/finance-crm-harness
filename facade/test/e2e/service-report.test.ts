// The Service report (Phase 1b spec 5.8, ADR 0021; acceptance C11 and C13), against the running stack.
// Its Cases belong to staff made here and were closed in a month of 2025 nothing else writes to. Each
// figure is compared with a separate count by Twenty itself. The arithmetic is unit-tested, and what both
// reports share (filters, links) is checked in sales-report.test.ts.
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
const count = async (...conditions: string[]): Promise<number> => (await asAdmin(`{ cases(filter: { and: [${conditions.join(', ')}] }) { totalCount } }`)).cases.totalCount;

const run = randomUUID().slice(0, 8);
const MONTH = { from: '2025-03-01', to: '2025-03-31' };
const IN_MONTH = '{ closedAt: { gte: "2025-02-28T17:00:00Z" } }, { closedAt: { lt: "2025-03-31T17:00:00Z" } }';
const SECRET = `Bí Mật ${run}`;
let adminToken: string;
let manager: TestUser;
let a: TestUser;
let b: TestUser;
let teamId: string;
let membershipId: string;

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
  const answer = await post(manager, 'service-report', { ...MONTH, ...filters });
  expect(answer.status, answer.text).toBe(200);
  return answer.body;
};
const on = (day: number) => new Date(Date.UTC(2025, 2, day, 3)).toISOString();
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

beforeAll(async () => {
  adminToken = await signInAsAdmin();
  manager = await createTestUser(adminToken, 'Manager');
  a = await createTestUser(adminToken, 'Service');
  b = await createTestUser(adminToken, 'Service');
  teamId = await create('Team', { name: `Report ${run}`, kind: 'SERVICE' });
  membershipId = await create('TeamMembership', { name: `Report ${run}`, teamId, memberId: a.memberId, limit: 30 });
  const personId = await create('Person', { name: { firstName: SECRET, lastName: '' } });
  const add = (owner: TestUser, data: Record<string, unknown>) => create('Case', { subject: SECRET, personId, ownerId: owner.memberId, caseType: 'ENQUIRY', ...data });
  const closed = (owner: TestUser, closedAt: string, closedInTime: boolean | null, caseType = 'ENQUIRY') =>
    add(owner, { caseType, status: 'CLOSED', openedAt: '2025-02-20T03:00:00.000Z', closedAt, closedInTime, resolution: 'ANSWERED', cause: 'OTHER' });
  await closed(a, on(3), true);
  await closed(a, on(4), false);
  await closed(a, on(5), true, 'COMPLAINT');
  await closed(a, on(6), null, 'COMPLAINT');
  await closed(b, on(7), false, 'DISPUTE');
  // The edges of the month in Vietnam: in at 00:00 on the 1st, out a second before and on 1 April.
  await closed(b, '2025-02-28T17:00:00.000Z', true);
  await closed(b, '2025-02-28T16:59:59.000Z', true);
  await closed(b, '2025-03-31T17:00:00.000Z', true);
  await add(a, { status: 'OPEN', openedAt: daysAgo(0.1) });
  await add(a, { status: 'WAITING_ON_BACK_OFFICE', openedAt: daysAgo(2) });
  await add(a, { status: 'WAITING_ON_CUSTOMER', openedAt: daysAgo(5), caseType: 'COMPLAINT' });
  await add(b, { status: 'IN_PROGRESS', openedAt: daysAgo(10) });
  await add(b, { status: 'WAITING_ON_BACK_OFFICE', openedAt: daysAgo(45) });
}, 180_000);

afterAll(async () => {
  if (membershipId) await asAdmin('mutation($id:UUID!){ destroyTeamMembership(id:$id){ id } }', { id: membershipId });
  if (teamId) await asAdmin('mutation($id:UUID!){ destroyTeam(id:$id){ id } }', { id: teamId });
  if (adminToken) await removeTestUsers(adminToken);
});

/** The report against Twenty's own counts, for one set of filters. */
async function compare(filters: Record<string, unknown>, ...conditions: string[]) {
  const r = await report(filters);
  const closed = (...more: string[]) => count('{ status: { eq: CLOSED } }', IN_MONTH, ...conditions, ...more);
  const open = (...more: string[]) => count('{ status: { neq: CLOSED } }', ...conditions, ...more);
  const IN_TIME = '{ closedInTime: { eq: true } }';
  const LATE = '{ closedInTime: { eq: false } }';

  expect(r.closed.total).toMatchObject({ closed: await closed(), inTime: await closed(IN_TIME), late: await closed(LATE), noDeadline: await closed('{ closedInTime: { is: NULL } }') });
  for (const row of r.closed.byType) {
    const type = `{ caseType: { eq: ${row.caseType} } }`;
    expect(row, row.caseType).toMatchObject({ closed: await closed(type), inTime: await closed(type, IN_TIME), late: await closed(type, LATE) });
  }
  const ofOwner = (id: string | null) => (id ? `{ ownerId: { eq: "${id}" } }` : '{ ownerId: { is: NULL } }');
  for (const row of r.closed.byOwner) {
    expect(row).toMatchObject({ closed: await closed(ofOwner(row.ownerId)), inTime: await closed(ofOwner(row.ownerId), IN_TIME), late: await closed(ofOwner(row.ownerId), LATE) });
  }
  const WAITING = '{ status: { eq: WAITING_ON_BACK_OFFICE } }';
  expect(r.open.total).toMatchObject({ open: await open(), waitingOnBackOffice: await open(WAITING) });
  const bounds = [0, 1, 3, 7, 30];
  for (const [i, from] of bounds.entries()) {
    const older = i + 1 < bounds.length ? [`{ openedAt: { gt: "${daysAgo(bounds[i + 1]!)}" } }`] : [];
    expect(r.open.total.byAge[i], `from ${from} days`).toBe(await open(...(from ? [`{ openedAt: { lte: "${daysAgo(from)}" } }`] : []), ...older));
  }
  for (const row of r.open.byOwner) expect(row).toMatchObject({ open: await open(ofOwner(row.ownerId)), waitingOnBackOffice: await open(ofOwner(row.ownerId), WAITING) });
  return r;
}

describe('the figures (C11)', () => {
  it('equal a separate count with no filter, and count whole days in Vietnam', async () => {
    const r = await compare({});
    expect(r.closed.total).toEqual({ closed: 6, inTime: 3, late: 2, noDeadline: 1, inTimeShare: 60 });
    expect(r.closed.byType.find((x: any) => x.caseType === 'COMPLAINT')).toEqual({ caseType: 'COMPLAINT', closed: 2, inTime: 1, late: 0, noDeadline: 1, inTimeShare: 100 });
    expect(r.open.byOwner.find((x: any) => x.ownerId === a.memberId)).toEqual({ ownerId: a.memberId, open: 3, byAge: [1, 1, 1, 0, 0], waitingOnBackOffice: 1 });
    expect(r.open.byOwner.find((x: any) => x.ownerId === b.memberId)).toEqual({ ownerId: b.memberId, open: 2, byAge: [0, 0, 0, 1, 1], waitingOnBackOffice: 1 });
  }, 90_000);

  it('equal a separate count with each filter; the period leaves open Cases alone', async () => {
    expect((await compare({ ownerId: b.memberId }, `{ ownerId: { eq: "${b.memberId}" } }`)).closed.total.closed).toBe(2);
    expect((await compare({ teamId }, `{ ownerId: { eq: "${a.memberId}" } }`)).open.total.open).toBe(3);
    expect((await compare({ caseType: 'COMPLAINT' }, '{ caseType: { eq: COMPLAINT } }')).closed.total.closed).toBe(2);
    const elsewhere = await report({ ownerId: a.memberId, from: '2024-02-01', to: '2024-02-29' });
    expect([elsewhere.closed.total.closed, elsewhere.open.total.open]).toEqual([0, 3]);
    expect(await report({ teamId, ownerId: b.memberId })).toMatchObject({ closed: { total: { closed: 0 } }, open: { total: { open: 0 } } });
  }, 120_000);
});

describe('who may see it, and what it says (C13)', () => {
  it('only a Manager or Admin gets figures or a link; the filters are checked', async () => {
    for (const who of [a, null]) {
      expect((await post(who, 'service-report', MONTH)).status).toBe(403);
      expect((await post(who, 'service-report-link', { ...MONTH, table: 'open' })).status).toBe(403);
    }
    expect((await post(manager, 'service-report', { ...MONTH, caseType: 'LOAN' })).status).toBe(422);
    expect((await post(manager, 'service-report-link', { ...MONTH, table: 'funnel' })).status).toBe(400);
    expect((await post(manager, 'service-report', MONTH)).text).not.toContain('Bí Mật');
  }, 60_000);

  it('gives each table as CSV with the filters in force; its links open no other report', async () => {
    const link = async (table: string): Promise<string> => (await post(manager, 'service-report-link', { ...MONTH, ownerId: a.memberId, table })).body.path;
    const get = async (path: string) => {
      const res = await fetch(`${inject('twenty').url}${path}`);
      return { status: res.status, text: await res.text() };
    };
    const types = await get(await link('types'));
    expect(types.status).toBe(200);
    expect(types.text).toContain('"Loại phiếu";"Đã đóng";"Đúng hạn";"Quá hạn";"Không có hạn";"% đúng hạn"');
    expect(types.text).toContain('"Khiếu nại";"2";"1";"0";"1";"100"');
    expect((await get(await link('owners'))).text).toContain('"Tổng cộng";"4";"2";"1";"1";"67"');
    const open = await link('open');
    expect((await get(open)).text).toContain('"Tổng cộng";"3";"1";"1";"1";"0";"0";"1"');
    expect((await get(open.replace('service-report-file', 'sales-report-file'))).status).toBe(403);
  }, 60_000);
});
