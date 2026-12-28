// Lead import and the Import pool (Phase 1b spec 5.3, acceptance C3, C4 and C13), against the running
// stack. A manager's page posts the rows; the test runs the scheduled functions on demand.
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { inject } from 'vitest';
import { call } from './facade.js';
import { clearOfSchedule, SCHEDULE_HOOK_TIMEOUT } from './schedule.js';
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
const count = async (plural: string, filter: string) => (await asAdmin(`{ ${plural}(filter: ${filter}) { totalCount } }`))[plural].totalCount as number;

const route = async (who: TestUser | null, method: 'GET' | 'POST', path: string, body?: unknown) => {
  const { url } = inject('twenty');
  const res = await fetch(`${url}/s/${path}`, {
    method,
    headers: { 'content-type': 'application/json', origin: url, ...(who ? { authorization: `Bearer ${who.token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, text, body: (() => { try { return JSON.parse(text); } catch { return null; } })() as any };
};

let adminToken: string;
async function runFunction(name: string): Promise<any> {
  const fns = await twentyGraphql('metadata', adminToken, '{ findManyLogicFunctions { id name } }');
  const fn = fns.data.findManyLogicFunctions.find((f: { name: string }) => f.name === name);
  const answer = await twentyGraphql('metadata', adminToken, 'mutation($i:ExecuteOneLogicFunctionInput!){ executeOneLogicFunction(input:$i){ data status error } }', { i: { id: fn.id, payload: {} } });
  const result = answer.data?.executeOneLogicFunction;
  if (answer.errors?.length || result?.status !== 'SUCCESS') throw new Error(`${name}: ${answer.errors?.[0]?.message ?? JSON.stringify(result?.error)}`);
  return result.data;
}

const readImport = async (id: string) =>
  (await asAdmin('query($id:UUID!){ leadImports(filter:{ id: { eq: $id } }){ edges { node { fileName status rowCount createdCount matchedCount rejectedCount rejectedRows startedAt finishedAt claimedUntil } } } }', { id })).leadImports.edges[0].node;
const batches = async (id: string) =>
  (await asAdmin('query($id:UUID!){ leadImportBatches(filter:{ leadImportId: { eq: $id } }, orderBy: [{ sequence: AscNullsLast }]){ edges { node { id sequence rows done nextIndex } } } }', { id })).leadImportBatches.edges.map((e: any) => e.node);
const leadsOf = async (id: string) =>
  (await asAdmin('query($id:UUID!){ opportunities(filter:{ leadImportId: { eq: $id } }, first: 200, orderBy: [{ createdAt: AscNullsLast }]){ totalCount edges { node { id stage ownerId inImportPool firstContactDueAt firstAssignedAt firstContactResult source requestId } } } }', { id })).opportunities;
const tasksOf = async (id: string) =>
  (await asAdmin('query($id:UUID!){ taskTargets(filter:{ targetLeadImportId: { eq: $id } }){ edges { node { task { title assigneeId bodyV2 { markdown } } } } } }', { id })).taskTargets.edges.map((e: any) => e.node.task);

/** Runs the sender until the import is done; the stack's own 5-minute run may be the one doing it. */
async function send(id: string): Promise<any> {
  for (let i = 0; i < 60; i++) {
    await runFunction('send-lead-imports');
    const state = await readImport(id);
    if (state.status === 'DONE') return state;
    await new Promise((r) => setTimeout(r, 2_000));
  }
  throw new Error(`Import ${id} is not done`);
}

let nextPhone = Math.floor(Math.random() * 9e7);
const phone = () => `09${String(nextPhone++).padStart(8, '0')}`;
const requestId = () => randomUUID().replaceAll('-', '');
// WALK_IN: this file's own rule sends them to its own Team.
const row = (n: number, over: Record<string, unknown> = {}) => ({ row: n, fullName: 'Trần Thị Đào', phone: phone(), productType: 'LOAN', source: 'WALK_IN', ...over });
const start = (who: TestUser | null, rows: unknown, over: Record<string, unknown> = {}) => route(who, 'POST', 'start-lead-import', { requestId: requestId(), fileName: 'khach.csv', rows, ...over });

let manager: TestUser;
let teamLead: TestUser;
const officers: TestUser[] = [];
let teamId: string;
let ruleId: string;
const memberships: string[] = [];

beforeAll(async () => {
  adminToken = await signInAsAdmin();
  manager = await createTestUser(adminToken, 'Manager');
  teamLead = await createTestUser(adminToken, 'Manager');
  for (let i = 0; i < 2; i++) officers.push(await createTestUser(adminToken, 'Sales'));
  // Nobody is in the Team at first, so the pool stays put until the test on handing it out.
  teamId = await create('Team', { name: 'Import', kind: 'SALES', leadId: teamLead.memberId });
  ruleId = await create('RoutingRule', { name: 'Import', priority: -3, source: 'WALK_IN', teamId, active: true });
}, 180_000);

afterAll(async () => {
  for (const [name, ids] of [['TeamMemberships', memberships], ['RoutingRules', [ruleId]], ['Teams', [teamId]]] as const) {
    if (ids.length && ids.every(Boolean)) await asAdmin(`mutation($ids:[UUID!]){ destroy${name}(filter:{ id: { in: $ids } }){ id } }`, { ids });
  }
  if (adminToken) await removeTestUsers(adminToken);
});

describe('who may import (C13)', () => {
  it('only a Manager or Admin: others are refused and nothing is saved', async () => {
    const before = await count('leadImports', '{ id: { is: NOT_NULL } }');
    const agent = await createTestUser(adminToken, 'Service');
    const newcomer = await createTestUser(adminToken, 'Member');
    for (const who of [officers[0]!, agent, newcomer]) {
      expect((await start(who, [row(2)])).status).toBe(403);
      expect((await route(who, 'POST', 'lead-import-link', { importId: randomUUID() })).status).toBe(403);
      expect((await route(who, 'GET', 'lead-imports')).body).toEqual({ mayImport: false, imports: [] });
    }
    expect((await start(null, [row(2)])).status).toBe(403);
    expect(await count('leadImports', '{ id: { is: NOT_NULL } }')).toBe(before);
  }, 60_000);

  it('a file over 5,000 rows, or rows the page would not send, are refused before anything is saved', async () => {
    const before = await count('leadImports', '{ id: { is: NOT_NULL } }');
    const many = Array.from({ length: 5_001 }, (_, i) => row(i + 2));
    expect(await start(manager, many)).toMatchObject({ status: 422, body: { error: expect.stringMatching(/5000/) } });
    expect((await start(manager, [])).status).toBe(422);
    expect((await start(manager, [row(2, { ownerId: manager.memberId })])).status).toBe(422);
    expect(await count('leadImports', '{ id: { is: NOT_NULL } }')).toBe(before);
  }, 60_000);
});

describe('an import (C3)', () => {
  it('of 1,000 rows ends with every row counted once, though a run died and two runs met', async () => {
    // A customer with an open deal for the product, and one whose deal is for the other product.
    const known = phone();
    const personId = await create('Person', { name: { firstName: 'Đã có', lastName: '' }, phones: { primaryPhoneNumber: known.slice(1), primaryPhoneCallingCode: '+84', primaryPhoneCountryCode: 'VN' } });
    await create('Opportunity', { name: 'Đang mở', stage: 'QUALIFIED', productType: 'LOAN', pointOfContactId: personId, ownerId: officers[0]!.memberId });

    const rows: Record<string, unknown>[] = Array.from({ length: 1_000 }, (_, i) => {
      if (i % 5 === 0) return row(i + 2); // 200 good rows
      if (i % 5 === 1) return row(i + 2, { phone: i === 1 ? '12345' : '' }); // 200 rejected
      return row(i + 2, { productType: 'Xe máy' }); // 600 rejected
    });
    rows[10] = row(12, { phone: known }); // matched: the open deal
    rows[15] = row(17, { phone: known, productType: 'Thẻ', source: 'Khách đến trực tiếp' }); // created: another product
    rows[700] = row(702, { phone: (rows[0] as any).phone }); // matched: the file repeats a customer, in another batch

    const body = { requestId: requestId(), fileName: 'khach tháng 1.csv', rows };
    const started = await route(manager, 'POST', 'start-lead-import', body);
    expect(started.status, started.text).toBe(200);
    const id = started.body.importId as string;
    // Pressing Start again is the same import.
    expect((await route(manager, 'POST', 'start-lead-import', body)).body).toEqual({ importId: id });
    expect((await batches(id)).map((b: any) => b.rows.length)).toEqual([500, 500]);

    // A run died after sending these two rows and before saving that it had.
    const crm = { key: inject('callerKeys').crm! };
    for (const r of [rows[0], rows[5]] as any[]) {
      const sent = await call(crm, 'POST', '/v1/leads', {
        body: { fullName: r.fullName, phone: r.phone, productType: r.productType, source: r.source, inImportPool: true },
        headers: { 'idempotency-key': `import:${id}:${r.row}` },
      });
      expect(sent.status).toBe(201);
    }
    await update('LeadImport', id, { status: 'RUNNING', claim: 'a-dead-run', claimedUntil: '2026-01-01T00:00:00.000Z' });

    // Two runs at once: one sends, the other steps aside.
    const outcomes = (await Promise.all([runFunction('send-lead-imports'), runFunction('send-lead-imports')])).map((r) => r.outcome);
    expect(outcomes).toContain('busy');
    const done = await send(id);

    expect(done).toMatchObject({ fileName: 'khach tháng 1.csv', rowCount: 1_000, createdCount: 198, matchedCount: 2, rejectedCount: 800, claimedUntil: null });
    expect(done.startedAt).not.toBeNull();
    expect(done.finishedAt).not.toBeNull();
    expect((await leadsOf(id)).totalCount).toBe(198);
    // The customers' data is gone; what is kept of a rejected row says nothing about the customer.
    expect((await batches(id)).map((b: any) => [b.rows, b.done])).toEqual([[null, true], [null, true]]);
    expect(done.rejectedRows).toHaveLength(800);
    expect(done.rejectedRows.slice(0, 2)).toEqual([
      { row: 3, code: 'INVALID_PHONE', reason: 'Số điện thoại không hợp lệ' },
      { row: 4, code: 'INVALID_PRODUCT', reason: 'Sản phẩm không hợp lệ' },
    ]);

    // One Task, to the lead of the Team its Leads go to.
    const tasks = await tasksOf(id);
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({ title: 'Đã nhập xong tệp: khach tháng 1.csv', assigneeId: teamLead.memberId });
    expect(tasks[0].bodyV2.markdown).toMatch(/198.*2 khách.*800/s);

    // In the pool from the start: no owner, no deadline, no "not routed" Task for any of them.
    const leads = (await leadsOf(id)).edges.map((e: any) => e.node);
    expect(leads.every((l: any) => l.inImportPool && !l.ownerId && !l.firstContactDueAt && l.stage === 'NEW')).toBe(true);
    expect(await count('taskTargets', `{ targetOpportunityId: { in: [${leads.slice(0, 50).map((l: any) => `"${l.id}"`).join(',')}] } }`)).toBe(0);

    // The rejected rows as a file, by a signed link and only by one.
    const { path } = (await route(manager, 'POST', 'lead-import-link', { importId: id })).body;
    const file = await route(null, 'GET', path.replace('/s/', ''));
    expect(file.status).toBe(200);
    expect(file.headers.get('content-type')).toMatch(/text\/csv/);
    expect(file.text.split('\r\n').slice(0, 2).map((l) => l.replace('\ufeff', ''))).toEqual(['"Hàng";"Mã";"Lý do"', '"3";"INVALID_PHONE";"Số điện thoại không hợp lệ"']);
    expect(file.text.trim().split('\r\n')).toHaveLength(801);
    expect((await route(null, 'GET', `lead-import-rejects?import=${id}`)).status).toBe(403);
    expect((await route(null, 'GET', path.replace('/s/', '').replace(id, randomUUID()))).status).toBe(403);

    const listed = (await route(manager, 'GET', 'lead-imports')).body;
    expect(listed.imports.find((i: any) => i.id === id)).toMatchObject({ status: 'DONE', createdCount: 198 });
    await asAdmin('mutation($id:UUID!){ destroyOpportunities(filter:{ leadImportId: { eq: $id } }){ id } }', { id });
  }, 280_000);

  it('whose rows were never all saved is closed, and what was saved is deleted', async () => {
    const id = await create('LeadImport', { fileName: 'dở dang.csv', rowCount: 900, createdAt: '2026-01-01T00:00:00.000Z' });
    await create('LeadImportBatch', { name: 'dở dang', leadImportId: id, sequence: 0, rows: [row(2)] });
    await runFunction('send-lead-imports');
    expect((await readImport(id)).status).toBe('FAILED');
    expect((await batches(id))[0]).toMatchObject({ rows: null, done: true });
    expect((await leadsOf(id)).totalCount).toBe(0);
  }, 60_000);
});

describe('the Import pool (C4)', () => {
  // These tests run the scan by hand: keep clear of the scheduled one.
  beforeEach(() => clearOfSchedule(60_000), SCHEDULE_HOOK_TIMEOUT);

  it('goes out oldest first and in turn, up to the limit less the free places, while a new Lead still finds room', async () => {
    const free: number = (await asAdmin('{ salesSettings(first: 1, orderBy: [{ createdAt: AscNullsLast }]) { edges { node { freePlaces } } } }')).salesSettings.edges[0].node.freePlaces;
    const id = (await start(manager, Array.from({ length: 10 }, (_, i) => row(i + 2)))).body.importId as string;
    await send(id);
    const inOrder = (await leadsOf(id)).edges.map((e: any) => e.node);
    expect(inOrder.map((l: any) => Number(l.requestId.split(':')[2]))).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);

    // A pool Lead whose own routing run is long past, and nobody in the Team: every scan leaves it alone.
    await runFunction('missed-first-contact');
    expect((await leadsOf(id)).edges.every((e: any) => e.node.inImportPool && !e.node.ownerId)).toBe(true);
    const old = await create('Opportunity', { name: 'Chờ lâu', stage: 'NEW', productType: 'LOAN', source: 'WALK_IN', inImportPool: true, leadImportId: id, createdAt: new Date(Date.now() - 10 * 60_000).toISOString() });
    await runFunction('missed-first-contact');
    expect(await count('taskTargets', `{ targetOpportunityId: { eq: "${old}" } }`)).toBe(0);
    await asAdmin('mutation($id:UUID!){ destroyOpportunity(id:$id){ id } }', { id: old });

    // Room for three each.
    for (const officer of officers) memberships.push(await create('TeamMembership', { name: 'Import', teamId, memberId: officer.memberId, limit: free + 3, available: true }));
    // The first officer holds an open Lead already.
    await create('Opportunity', { name: 'Đang giữ', stage: 'CONTACTED', ownerId: officers[0]!.memberId });
    await runFunction('missed-first-contact');

    const after = (await leadsOf(id)).edges.map((e: any) => e.node);
    const [a, b] = officers.map((o) => o.memberId);
    expect(after.map((l: any) => l.ownerId)).toEqual([a, b, a, b, b, null, null, null, null, null]);
    for (const l of after.slice(0, 5)) {
      expect(l.inImportPool).toBe(false);
      expect(Date.parse(l.firstContactDueAt)).toBeGreaterThan(Date.now());
      expect(l).toMatchObject({ firstAssignedAt: expect.any(String), firstContactResult: 'WAITING' });
    }
    expect(after.slice(5).every((l: any) => l.inImportPool && !l.firstContactDueAt && !l.firstAssignedAt)).toBe(true);

    // Nothing more goes out, and a new Lead from another way in takes a free place at once.
    await runFunction('missed-first-contact');
    expect((await leadsOf(id)).edges.filter((e: any) => e.node.ownerId)).toHaveLength(5);
    const fresh = await create('Opportunity', { name: 'Khách mới', stage: 'NEW', productType: 'LOAN', source: 'WALK_IN' });
    let owner: string | null = null;
    for (let i = 0; i < 60 && !owner; i++) {
      await new Promise((r) => setTimeout(r, 500));
      owner = (await asAdmin('query($id:UUID!){ opportunities(filter:{ id: { eq: $id } }){ edges { node { ownerId } } } }', { id: fresh })).opportunities.edges[0].node.ownerId;
    }
    expect([a, b]).toContain(owner);
    expect(await tasksOf(id)).toHaveLength(1);
  }, 180_000);

  it('its mark and import cannot be edited by staff', async () => {
    const id = await create('Opportunity', { name: 'Khoá', stage: 'NEW', ownerId: officers[0]!.memberId });
    for (const who of [officers[0]!, manager]) {
      for (const data of ['inImportPool: true', `leadImportId: "${randomUUID()}"`]) {
        const { errors } = await twentyGraphql('graphql', who.token, `mutation($id:UUID!){ updateOpportunity(id:$id, data:{ ${data} }){ id } }`, { id });
        expect(errors?.[0]?.message, data).toMatch(/permission/i);
      }
    }
  });
});
