// Work orders and urgent cards (Phase 1b spec 5.6, ADR 0019; acceptance C7 second half, C9), against the
// running stack. The Service setting points at this file's own Teams while it runs. That an urgent
// deadline counts Sundays and Holidays is unit-tested (twenty-app/test/work-orders.test.ts).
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
const create = async (singular: string, data: Record<string, unknown>): Promise<string> =>
  (await asAdmin(`mutation($data:${singular}CreateInput!){ create${singular}(data:$data){ id } }`, { data }))[`create${singular}`].id;
const change = (singular: string, id: string, data: Record<string, unknown>) =>
  asAdmin(`mutation($id:UUID!, $data:${singular}UpdateInput!){ update${singular}(id:$id, data:$data){ id } }`, { id, data });

const readCase = async (id: string) =>
  (await asAdmin('query($id:UUID!){ cases(filter:{ id: { eq: $id } }){ edges { node { status dueAt ownerId pausedAt cardRequestReason cardNotBlocked } } } }', { id })).cases.edges[0].node;
const ordersOf = async (caseId: string): Promise<any[]> =>
  (await asAdmin('query($id:UUID!){ workOrders(filter:{ caseId: { eq: $id } }, orderBy:[{ createdAt: AscNullsLast }]){ edges { node { id name workType urgent status description result ownerId teamId dueAt overdue finishedAt createdAt } } } }', { id: caseId })).workOrders.edges.map((e: any) => e.node);
const tasksOn = async (target: 'targetCaseId' | 'targetWorkOrderId', id: string): Promise<{ title: string; assigneeId: string }[]> =>
  (await asAdmin(`query($id:UUID!){ taskTargets(filter:{ ${target}: { eq: $id } }){ edges { node { task { title assigneeId } } } } }`, { id })).taskTargets.edges.map((e: any) => e.node.task);

const post = async (who: TestUser | null, path: string, body: Record<string, unknown>) => {
  const { url } = inject('twenty');
  const res = await fetch(`${url}/s/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: url, ...(who ? { authorization: `Bearer ${who.token}` } : {}) },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
};
const raise = (who: TestUser | null, caseId: string, more: Record<string, unknown> = {}) =>
  post(who, 'raise-work-order', { caseId, workType: 'SYSTEM_CHANGE', description: 'Đổi ngày trả nợ', requestId: randomUUID(), ...more });
const finish = (who: TestUser | null, workOrderId: string, status = 'DONE', result = 'Đã làm xong') => post(who, 'update-work-order', { workOrderId, status, result });
const closeCase = (caseId: string, status = 'CLOSED') => post(agent, 'change-case-status', { caseId, status, resolution: 'FIXED', cause: 'OTHER' });

async function runScan(): Promise<void> {
  const fns = await twentyGraphql('metadata', adminToken, '{ findManyLogicFunctions { id name } }');
  const fn = fns.data.findManyLogicFunctions.find((f: { name: string }) => f.name === 'work-order-scan');
  const answer = await twentyGraphql('metadata', adminToken, 'mutation($i:ExecuteOneLogicFunctionInput!){ executeOneLogicFunction(input:$i){ status error } }', { i: { id: fn.id, payload: {} } });
  expect(answer.data?.executeOneLogicFunction?.status, JSON.stringify(answer)).toBe('SUCCESS');
}

async function until<T>(read: () => Promise<T>, ok: (value: T) => boolean, seconds = 60): Promise<T> {
  let value = await read();
  for (const end = Date.now() + seconds * 1000; !ok(value) && Date.now() < end; value = await read()) await new Promise((r) => setTimeout(r, 500));
  expect(ok(value), JSON.stringify(value)).toBe(true);
  return value;
}

const run = randomUUID().slice(0, 8);
const HOUR = 3_600_000;
let adminToken: string;
let agent: TestUser;
let officer: TestUser;
let teamLead: TestUser;
let worker: TestUser;
let second: TestUser;
let blocker: TestUser;
let backOffice: string;
let cardOps: string;
let setting: { id: string; backOfficeTeamId: string | null; cardOperationsTeamId: string | null };
const memberships: Record<string, string> = {};

/** A Case the agent owns, once its own routing run has given it its deadline. */
async function newCase(over: Record<string, unknown> = {}): Promise<string> {
  const id = await create('Case', { subject: `Work ${run}`, caseType: 'CARD_REQUEST', ownerId: agent.memberId, ...over });
  await until(() => readCase(id), (c) => !!c.dueAt);
  return id;
}
const urgentOf = (caseId: string) => until(() => ordersOf(caseId), (all) => all.some((w) => w.urgent)).then((all) => all.find((w) => w.urgent)!);

beforeAll(async () => {
  adminToken = await signInAsAdmin();
  agent = await createTestUser(adminToken, 'Service');
  worker = await createTestUser(adminToken, 'Service');
  second = await createTestUser(adminToken, 'Service');
  blocker = await createTestUser(adminToken, 'Service');
  teamLead = await createTestUser(adminToken, 'Manager');
  officer = await createTestUser(adminToken, 'Sales');
  setting = (await asAdmin('{ serviceSettings(first: 1, orderBy: [{ createdAt: AscNullsLast }]){ edges { node { id backOfficeTeamId cardOperationsTeamId } } } }')).serviceSettings.edges[0].node;
  backOffice = await create('Team', { name: `Back office ${run}`, kind: 'BACK_OFFICE', leadId: teamLead.memberId });
  cardOps = await create('Team', { name: `Card operations ${run}`, kind: 'CARD_OPERATIONS', leadId: teamLead.memberId });
  for (const [name, teamId, user] of [['worker', backOffice, worker], ['second', backOffice, second], ['blocker', cardOps, blocker]] as const) {
    memberships[name] = await create('TeamMembership', { name: `Work ${run}`, teamId, memberId: user.memberId, limit: 50, available: true });
  }
  await change('ServiceSetting', setting.id, { backOfficeTeamId: backOffice, cardOperationsTeamId: cardOps });
}, 240_000);

afterAll(async () => {
  if (setting) await change('ServiceSetting', setting.id, { backOfficeTeamId: setting.backOfficeTeamId, cardOperationsTeamId: setting.cardOperationsTeamId });
  for (const [name, ids] of [['TeamMemberships', Object.values(memberships)], ['Teams', [backOffice, cardOps]]] as const) {
    if (ids.length && ids.every(Boolean)) await asAdmin(`mutation($ids:[UUID!]){ destroy${name}(filter:{ id: { in: $ids } }){ id } }`, { ids });
  }
  if (adminToken) await removeTestUsers(adminToken);
}, 60_000);

// These tests run the scan by hand: keep clear of the scheduled one.
beforeEach(() => clearOfSchedule(60_000), SCHEDULE_HOOK_TIMEOUT);

describe('raising a Work order', () => {
  it('goes to the Back office members in turn, and the Case waits with its clock running', async () => {
    const id = await newCase();
    const before = await readCase(id);
    const requestId = randomUUID();
    const first = await raise(agent, id, { requestId });
    expect(first).toMatchObject({ status: 201, body: { workOrderId: expect.any(String) } });
    // The same form sent again is the same Work order.
    expect((await raise(agent, id, { requestId })).body).toEqual(first.body);
    expect((await raise(agent, id)).status).toBe(201);

    const orders = await ordersOf(id);
    expect(orders).toHaveLength(2);
    expect(orders.map((w) => w.ownerId).sort()).toEqual([worker.memberId, second.memberId].sort());
    expect(orders[0]).toMatchObject({ name: `Thay đổi trên hệ thống: Work ${run}`, workType: 'SYSTEM_CHANGE', urgent: false, status: 'OPEN', description: 'Đổi ngày trả nợ', teamId: backOffice, overdue: false });
    expect(Date.parse(orders[0].dueAt)).toBeGreaterThan(Date.now());
    expect(await readCase(id)).toMatchObject({ status: 'WAITING_ON_BACK_OFFICE', ownerId: agent.memberId, dueAt: before.dueAt, pausedAt: null });
  }, 90_000);

  it('a Case that waited on the customer takes up its clock again', async () => {
    const id = await newCase();
    await post(agent, 'change-case-status', { caseId: id, status: 'WAITING_ON_CUSTOMER' });
    expect((await readCase(id)).pausedAt).not.toBeNull();
    expect((await raise(agent, id)).status).toBe(201);
    expect(await readCase(id)).toMatchObject({ status: 'WAITING_ON_BACK_OFFICE', pausedAt: null });
  }, 60_000);

  it('needs a description, an open Case and the right to edit it', async () => {
    const id = await newCase();
    expect((await raise(agent, id, { description: '  ' })).status).toBe(422);
    expect((await raise(agent, id, { workType: 'OTHER' })).status).toBe(400);
    expect((await raise(officer, id)).status).toBe(403);
    expect((await raise(null, id)).status).toBeGreaterThanOrEqual(401);
    expect((await closeCase(id)).status).toBe(200);
    expect((await raise(agent, id)).status).toBe(422);
    expect(await ordersOf(id)).toEqual([]);
  }, 60_000);

  it('with nobody free it waits unowned, and the Team lead is told', async () => {
    const id = await newCase();
    for (const name of ['worker', 'second']) await change('TeamMembership', memberships[name]!, { limit: 0 });
    try {
      await raise(agent, id);
    } finally {
      for (const name of ['worker', 'second']) await change('TeamMembership', memberships[name]!, { limit: 50 });
    }
    const [w] = await ordersOf(id);
    expect(w).toMatchObject({ ownerId: null, teamId: backOffice, status: 'OPEN' });
    expect(await tasksOn('targetWorkOrderId', w.id)).toEqual([{ title: `Yêu cầu nghiệp vụ chưa được phân công: ${w.name}`, assigneeId: teamLead.memberId }]);
  }, 60_000);

  it('one added in a table, without the form, is routed too', async () => {
    const id = await newCase();
    const { data, errors } = await twentyGraphql('graphql', agent.token, 'mutation($data:WorkOrderCreateInput!){ createWorkOrder(data:$data){ id } }', { data: { name: 'Thêm trong bảng', caseId: id } });
    expect(errors).toBeUndefined();
    const [w] = await until(() => ordersOf(id), (all) => !!all[0]?.dueAt && !!all[0]?.ownerId);
    expect(w).toMatchObject({ id: data.createWorkOrder.id, teamId: backOffice, urgent: false });
    expect((await readCase(id)).status).toBe('WAITING_ON_BACK_OFFICE');
  }, 90_000);
});

describe('finishing (C7, C9)', () => {
  it('Done needs a result; the last one finished returns the Case to its owner, who gets one Task', async () => {
    const id = await newCase();
    await raise(agent, id);
    await raise(agent, id);
    const [a, b] = await ordersOf(id);

    // The Case cannot be closed or taken back while one is open (C7).
    expect(await closeCase(id)).toMatchObject({ status: 422, body: { error: expect.stringContaining('2 yêu cầu nghiệp vụ') } });
    expect((await closeCase(id, 'IN_PROGRESS')).status).toBe(422);

    expect((await finish(worker, a.id, 'DONE', '  ')).status).toBe(422);
    expect((await finish(officer, a.id)).status).toBe(403);
    expect((await finish(worker, a.id, 'IN_PROGRESS')).status).toBe(200);
    expect((await finish(worker, a.id)).status).toBe(200);
    expect(await readCase(id)).toMatchObject({ status: 'WAITING_ON_BACK_OFFICE' });
    expect(await tasksOn('targetCaseId', id)).toEqual([]);

    expect((await finish(second, b.id, 'CANCELLED', '')).status).toBe(200);
    expect(await readCase(id)).toMatchObject({ status: 'IN_PROGRESS', ownerId: agent.memberId });
    expect(await tasksOn('targetCaseId', id)).toEqual([{ title: `Phiếu quay lại xử lý: Work ${run}`, assigneeId: agent.memberId }]);
    const done = (await ordersOf(id))[0];
    expect(done).toMatchObject({ status: 'DONE', result: 'Đã làm xong' });
    expect(done.finishedAt).not.toBeNull();
    // Finished stays finished, and the Case can now be closed.
    expect((await finish(worker, a.id, 'OPEN')).status).toBe(422);
    expect((await closeCase(id)).status).toBe(200);
  }, 90_000);

  it('two last ones finished at once still give one Task', async () => {
    const id = await newCase();
    await raise(agent, id);
    await raise(agent, id);
    const orders = await ordersOf(id);
    expect((await Promise.all(orders.map((w) => finish(worker, w.id)))).map((r) => r.status)).toEqual([200, 200]);
    expect((await readCase(id)).status).toBe('IN_PROGRESS');
    expect(await tasksOn('targetCaseId', id)).toHaveLength(1);
  }, 60_000);

  it("staff cannot write the App's fields directly", async () => {
    const id = await newCase();
    await raise(agent, id);
    const [w] = await ordersOf(id);
    for (const who of [worker, teamLead]) {
      for (const data of [{ status: 'DONE' }, { result: 'x' }, { urgent: true }, { dueAt: new Date().toISOString() }, { overdue: true }, { finishedAt: new Date().toISOString() }]) {
        const { errors } = await twentyGraphql('graphql', who.token, 'mutation($id:UUID!, $data:WorkOrderUpdateInput!){ updateWorkOrder(id:$id, data:$data){ id } }', { id: w.id, data });
        expect(errors?.[0]?.message, `${who.role} ${JSON.stringify(data)}`).toMatch(/permission/i);
      }
      const { errors } = await twentyGraphql('graphql', who.token, 'mutation($id:UUID!){ updateCase(id:$id, data:{ cardNotBlocked: false }){ id } }', { id });
      expect(errors?.[0]?.message).toMatch(/permission/i);
    }
  }, 60_000);
});

describe('a lost or stolen card (C9)', () => {
  it('from another system: one urgent Work order within a minute; Done confirms the block and returns the Case', async () => {
    const cif = `CIF-${randomUUID().slice(0, 8)}`;
    await call('etl', 'PUT', `/v1/people/${cif}`, { body: { fullName: 'Trần Thị Mai', phone: `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}` } });
    const started = Date.now();
    const res = await call('service', 'POST', '/v1/cases', {
      body: { person: { externalId: cif }, type: 'CARD_REQUEST', cardRequestReason: 'STOLEN', subject: `Stolen ${run}` },
      headers: { 'idempotency-key': `work-${randomUUID()}` },
    });
    expect(res.status).toBe(201);
    const id = res.body.caseId as string;
    const w = await urgentOf(id);
    expect(Date.now() - started).toBeLessThan(60_000);
    expect(w).toMatchObject({ name: `Khoá thẻ: Stolen ${run}`, workType: 'BLOCK_CARD', status: 'OPEN', ownerId: blocker.memberId, teamId: cardOps });
    // An hour by the clock, whatever the time of day this runs.
    expect(Math.abs(Date.parse(w.dueAt) - Date.parse(w.createdAt) - HOUR)).toBeLessThan(30_000);
    expect(await readCase(id)).toMatchObject({ status: 'WAITING_ON_BACK_OFFICE', cardRequestReason: 'STOLEN', cardNotBlocked: true });
    await until(() => tasksOn('targetWorkOrderId', w.id), (tasks) => tasks.length === 1 && tasks[0]!.assigneeId === blocker.memberId);

    // Marked again, and scanned: never a second one.
    await change('Case', id, { cardRequestReason: 'LOST' });
    await runScan();
    await new Promise((r) => setTimeout(r, 5_000));
    expect(await ordersOf(id)).toHaveLength(1);

    await until(() => readCase(id), (c) => !!c.dueAt);
    await change('Case', id, { ownerId: agent.memberId });
    expect((await finish(blocker, w.id, 'DONE', 'Đã khoá thẻ')).status).toBe(200);
    expect(await readCase(id)).toMatchObject({ status: 'IN_PROGRESS', cardNotBlocked: false });
    expect((await tasksOn('targetCaseId', id)).filter((t) => t.title.startsWith('Phiếu quay lại xử lý'))).toEqual([{ title: `Phiếu quay lại xử lý: Stolen ${run}`, assigneeId: agent.memberId }]);
  }, 150_000);

  it('marked on screen with nobody free: it goes to the Team lead; cancelled, the card is still not confirmed', async () => {
    const id = await newCase();
    await change('TeamMembership', memberships.blocker!, { available: false });
    try {
      const { errors } = await twentyGraphql('graphql', agent.token, 'mutation($id:UUID!){ updateCase(id:$id, data:{ cardRequestReason: LOST }){ id } }', { id });
      expect(errors).toBeUndefined();
      const w = await urgentOf(id);
      expect(w.ownerId).toBe(teamLead.memberId);
      await until(() => tasksOn('targetWorkOrderId', w.id), (tasks) => tasks.length === 1 && tasks[0]!.assigneeId === teamLead.memberId);
      expect((await finish(teamLead, w.id, 'CANCELLED', 'Tạo nhầm')).status).toBe(200);
      expect(await readCase(id)).toMatchObject({ status: 'IN_PROGRESS', cardNotBlocked: true });
      // Corrected, the warning goes.
      await change('Case', id, { cardRequestReason: 'OTHER' });
      await until(() => readCase(id), (c) => c.cardNotBlocked === false);
      // Lost after all: it warns again, with no second urgent one.
      await change('Case', id, { cardRequestReason: 'LOST' });
      await until(() => readCase(id), (c) => c.cardNotBlocked === true);
      expect(await ordersOf(id)).toHaveLength(1);
    } finally {
      await change('TeamMembership', memberships.blocker!, { available: true });
    }
  }, 150_000);

  it('marked by mistake: corrected first and cancelled after, the warning goes too', async () => {
    const id = await newCase({ cardRequestReason: 'LOST' });
    const w = await urgentOf(id);
    await change('Case', id, { cardRequestReason: 'OTHER' });
    expect((await finish(blocker, w.id, 'CANCELLED', 'Tạo nhầm')).status).toBe(200);
    await until(() => readCase(id), (c) => c.cardNotBlocked === false && c.status === 'IN_PROGRESS');
  }, 90_000);

  it('another reason raises nothing, and the API takes a reason only on a card request', async () => {
    const id = await newCase({ cardRequestReason: 'OTHER' });
    await new Promise((r) => setTimeout(r, 5_000));
    expect(await ordersOf(id)).toEqual([]);
    const res = await call('service', 'POST', '/v1/cases', {
      body: { person: { phone: '0900000000' }, type: 'ENQUIRY', cardRequestReason: 'LOST', subject: 'x' },
      headers: { 'idempotency-key': `work-${randomUUID()}` },
    });
    expect(res.status).toBe(422);
    expect(res.body).toMatchObject({ error: { code: 'VALIDATION_FAILED', field: 'cardRequestReason' } });
  }, 60_000);
});

it('past its deadline: marked overdue, with one Task to the Team lead', async () => {
  const id = await newCase();
  await raise(agent, id);
  const [w] = await ordersOf(id);
  await change('WorkOrder', w.id, { dueAt: new Date(Date.now() - HOUR).toISOString() });
  await runScan();
  await runScan();
  expect((await ordersOf(id))[0]).toMatchObject({ overdue: true, status: 'OPEN', ownerId: w.ownerId });
  expect(await tasksOn('targetWorkOrderId', w.id)).toEqual([{ title: `Yêu cầu nghiệp vụ quá hạn: ${w.name}`, assigneeId: teamLead.memberId }]);
}, 90_000);
