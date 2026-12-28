// Change status (Phase 1b spec 5.5, ADR 0018; acceptance C7 in part, C8), against the running stack.
// Agents call the route the button calls, with their own sign-in. The clock's arithmetic is unit-tested
// (twenty-app/test/case-status.test.ts); here pauses are given a start in the past, and the deadline
// must match the working time by the workspace's own calendar.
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
const updateCase = (id: string, data: Record<string, unknown>) => asAdmin('mutation($id:UUID!, $data:CaseUpdateInput!){ updateCase(id:$id, data:$data){ id } }', { id, data });

const FIELDS = 'status resolution cause closedAt closedInTime ownerId dueAt openedAt clockStartedAt pausedAt pausedMinutes warned overdue reopenedCount';
const read = async (id: string) => (await asAdmin(`query($id:UUID!){ cases(filter:{ id: { eq: $id } }){ edges { node { ${FIELDS} } } } }`, { id })).cases.edges[0].node;
const notesOf = async (id: string) =>
  (await asAdmin('query($id:UUID!){ noteTargets(filter:{ targetCaseId: { eq: $id } }, orderBy: [{ createdAt: AscNullsLast }]){ edges { node { note { title bodyV2 { markdown } } } } } }', { id })).noteTargets.edges.map((e: any) => ({
    title: e.node.note.title as string,
    body: e.node.note.bodyV2.markdown as string,
  }));
const tasksOf = async (id: string) => (await asAdmin('query($id:UUID!){ taskTargets(filter:{ targetCaseId: { eq: $id } }){ edges { node { task { title assigneeId } } } } }', { id })).taskTargets.edges.map((e: any) => e.node.task);

const change = async (who: TestUser | null, caseId: string, status: string, more: Record<string, unknown> = {}) => {
  const { url } = inject('twenty');
  const res = await fetch(`${url}/s/change-case-status`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: url, ...(who ? { authorization: `Bearer ${who.token}` } : {}) },
    body: JSON.stringify({ caseId, status, ...more }),
  });
  return { status: res.status, body: (await res.json().catch(() => null)) as any };
};

async function runScan(): Promise<void> {
  const fns = await twentyGraphql('metadata', adminToken, '{ findManyLogicFunctions { id name } }');
  const fn = fns.data.findManyLogicFunctions.find((f: { name: string }) => f.name === 'case-deadlines');
  const answer = await twentyGraphql('metadata', adminToken, 'mutation($i:ExecuteOneLogicFunctionInput!){ executeOneLogicFunction(input:$i){ status error } }', { i: { id: fn.id, payload: {} } });
  expect(answer.data?.executeOneLogicFunction?.status, JSON.stringify(answer)).toBe('SUCCESS');
}

const run = randomUUID().slice(0, 8);
const HOUR = 3_600_000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR).toISOString();
const CLOSING = { resolution: 'FIXED', cause: 'SYSTEM_ERROR' };

let adminToken: string;
let agent: TestUser;
let colleague: TestUser;
let teamLead: TestUser;
let officer: TestUser;
let teamId: string;
let ruleId: string;
const memberships: Record<string, string> = {};

/** A Case the agent owns, once its own routing run has given it its deadline. */
async function newCase(over: Record<string, unknown> = {}): Promise<string> {
  const id = await create('Case', { subject: `Status ${run}`, caseType: 'DISPUTE', ownerId: agent.memberId });
  for (let i = 0; i < 60 && !(await read(id)).dueAt; i++) await new Promise((r) => setTimeout(r, 500));
  expect((await read(id)).dueAt).not.toBeNull();
  if (Object.keys(over).length) await updateCase(id, over);
  return id;
}

beforeAll(async () => {
  adminToken = await signInAsAdmin();
  agent = await createTestUser(adminToken, 'Service');
  colleague = await createTestUser(adminToken, 'Service');
  teamLead = await createTestUser(adminToken, 'Manager');
  officer = await createTestUser(adminToken, 'Sales');
  teamId = await create('Team', { name: `Status ${run}`, kind: 'SERVICE', leadId: teamLead.memberId });
  ruleId = await create('CaseRouting', { name: `Status ${run}`, priority: -2, caseType: 'DISPUTE', teamId, active: true });
  for (const [name, user] of [['agent', agent], ['colleague', colleague]] as const) {
    memberships[name] = await create('TeamMembership', { name: `Status ${run}`, teamId, memberId: user.memberId, limit: 50, available: true });
  }
}, 180_000);

afterAll(async () => {
  for (const [name, ids] of [['TeamMemberships', Object.values(memberships)], ['CaseRoutings', [ruleId]], ['Teams', [teamId]]] as const) {
    if (ids.length && ids.every(Boolean)) await asAdmin(`mutation($ids:[UUID!]){ destroy${name}(filter:{ id: { in: $ids } }){ id } }`, { ids });
  }
  if (adminToken) await removeTestUsers(adminToken);
});

// These tests run the scan by hand: keep clear of the scheduled one.
beforeEach(() => clearOfSchedule(30_000), SCHEDULE_HOOK_TIMEOUT);

describe('the status lock (C7)', () => {
  it('nobody on the staff can write the status, or what closing records, directly', async () => {
    const id = await newCase();
    for (const who of [agent, teamLead]) {
      for (const data of [{ status: 'CLOSED' }, { resolution: 'FIXED' }, { cause: 'OTHER' }, { closedAt: ago(0) }, { closedInTime: true }, { pausedAt: ago(0) }, { pausedMinutes: 60 }, { clockStartedAt: ago(0) }, { reopenedCount: 0 }]) {
        const { errors } = await twentyGraphql('graphql', who.token, 'mutation($id:UUID!, $data:CaseUpdateInput!){ updateCase(id:$id, data:$data){ id } }', { id, data });
        expect(errors?.[0]?.message, `${who.role} ${JSON.stringify(data)}`).toMatch(/permission/i);
      }
    }
    expect((await read(id)).status).toBe('OPEN');
  }, 60_000);

  it('an agent still opens a Case and edits its other fields; a new Case is Open', async () => {
    const made = await twentyGraphql('graphql', agent.token, 'mutation($data:CaseCreateInput!){ createCase(data:$data){ id status } }', { data: { subject: `Status ${run}`, caseType: 'DISPUTE', ownerId: agent.memberId } });
    expect(made.errors).toBeUndefined();
    expect(made.data.createCase.status).toBe('OPEN');
    const edited = await twentyGraphql('graphql', agent.token, 'mutation($id:UUID!){ updateCase(id:$id, data:{ subject: "Đã sửa" }){ id } }', { id: made.data.createCase.id });
    expect(edited.errors).toBeUndefined();
  });

  it('refuses a move not offered, an unknown status, someone who may not work Cases, and a call without a sign-in', async () => {
    const id = await newCase({ status: 'IN_PROGRESS' });
    expect((await change(agent, id, 'OPEN')).status).toBe(422);
    expect((await change(agent, id, 'toString')).status).toBe(400);
    expect((await change(officer, id, 'WAITING_ON_CUSTOMER')).status).toBe(403);
    expect((await change(null, id, 'WAITING_ON_CUSTOMER')).status).toBe(403);
    expect((await change(agent, randomUUID(), 'CLOSED', CLOSING)).status).toBe(404);
    expect((await read(id)).status).toBe('IN_PROGRESS');
    expect(await notesOf(id)).toEqual([]);
  }, 60_000);
});

describe('closing (C7)', () => {
  it('is refused without a resolution or a cause, naming what is missing', async () => {
    const id = await newCase();
    expect(await change(agent, id, 'CLOSED')).toMatchObject({ status: 422, body: { missing: ['resolution', 'cause'], error: 'Hãy nhập kết quả và nguyên nhân trước khi đóng phiếu.' } });
    expect((await change(agent, id, 'CLOSED', { resolution: 'FIXED' })).body.missing).toEqual(['cause']);
    expect((await change(agent, id, 'CLOSED', { ...CLOSING, resolution: 'NOT_ONE' })).body.missing).toEqual(['resolution']);
    expect(await read(id)).toMatchObject({ status: 'OPEN', resolution: null, cause: null, closedAt: null, closedInTime: null });
  }, 60_000);

  it('records when, how and whether in time, with a note naming who', async () => {
    const id = await newCase();
    expect(await change(agent, id, 'CLOSED', CLOSING)).toEqual({ status: 200, body: { status: 'CLOSED' } });
    const c = await read(id);
    expect(c).toMatchObject({ status: 'CLOSED', ...CLOSING, closedInTime: true });
    expect(Math.abs(Date.parse(c.closedAt) - Date.now())).toBeLessThan(60_000);
    const [note, ...others] = await notesOf(id);
    expect(others).toEqual([]);
    expect(note!.title).toBe('Trạng thái: Mới mở → Đã đóng');
    expect(note!.body).toMatch(/đã đổi bằng nút Đổi trạng thái[\s\S]*Kết quả: Đã khắc phục[\s\S]*Nguyên nhân: Lỗi hệ thống/);
    // Pressing twice is one change.
    expect((await change(agent, id, 'CLOSED', CLOSING)).status).toBe(200);
    expect(await notesOf(id)).toHaveLength(1);

    const late = await newCase({ dueAt: ago(1) });
    await change(agent, late, 'CLOSED', CLOSING);
    expect((await read(late)).closedInTime).toBe(false);
  }, 60_000);

  it('two people at once: one closes it, the other is told', async () => {
    const id = await newCase();
    const answers = await Promise.all([change(agent, id, 'CLOSED', CLOSING), change(colleague, id, 'WAITING_ON_CUSTOMER')]);
    const { status } = await read(id);
    const won = answers.filter((a) => a.status === 200);
    // Run one after the other, the second may be a move of its own, or one no longer offered.
    expect(answers.every((a) => [200, 409, 422].includes(a.status))).toBe(true);
    expect(await notesOf(id)).toHaveLength(won.length);
    expect(['CLOSED', 'WAITING_ON_CUSTOMER']).toContain(status);
  }, 60_000);
});

describe('waiting on the customer (C8)', () => {
  it('no warning or overdue while paused; the deadline moves by the working time paused, and the Case is then judged as before', async () => {
    const id = await newCase();
    expect((await change(agent, id, 'WAITING_ON_CUSTOMER')).status).toBe(200);
    expect((await read(id)).pausedAt).not.toBeNull();
    // Paused two weeks ago with a week in hand: a week past the deadline by now.
    const [pausedAt, dueAt] = [ago(336), ago(168)];
    await updateCase(id, { openedAt: ago(340), pausedAt, dueAt });
    await runScan();
    expect(await read(id)).toMatchObject({ warned: false, overdue: false, dueAt });
    expect(await tasksOf(id)).toEqual([]);

    expect((await change(agent, id, 'IN_PROGRESS')).status).toBe(200);
    const c = await read(id);
    expect(c).toMatchObject({ status: 'IN_PROGRESS', pausedAt: null });
    expect(c.pausedMinutes).toBeGreaterThan(60);
    expect(Date.parse(c.dueAt)).toBeGreaterThan(Date.now());
    expect((await notesOf(id)).map((n: any) => n.title)).toEqual(['Trạng thái: Mới mở → Chờ khách hàng', 'Trạng thái: Chờ khách hàng → Đang xử lý']);
  }, 90_000);

  it('an overdue Case stays overdue while it waits, and after', async () => {
    const id = await newCase({ dueAt: ago(400), overdue: true });
    await change(agent, id, 'WAITING_ON_CUSTOMER');
    await runScan();
    expect((await read(id)).overdue).toBe(true);
    await change(agent, id, 'IN_PROGRESS');
    expect((await read(id)).overdue).toBe(true);
  }, 90_000);

  it('closed while waiting, it is judged on the moved deadline', async () => {
    const id = await newCase();
    await change(agent, id, 'WAITING_ON_CUSTOMER');
    await updateCase(id, { openedAt: ago(340), pausedAt: ago(336), dueAt: ago(168) });
    await change(agent, id, 'CLOSED', CLOSING);
    expect(await read(id)).toMatchObject({ status: 'CLOSED', pausedAt: null, closedInTime: true });
  }, 60_000);
});

describe('reopening (C8)', () => {
  it('needs a reason; starts a full new deadline, clears the flags, and keeps the old closing in a note', async () => {
    const id = await newCase();
    const first = await read(id);
    await updateCase(id, { openedAt: ago(500), dueAt: ago(400), warned: true, overdue: true, pausedMinutes: 90 });
    await change(agent, id, 'CLOSED', CLOSING);

    expect(await change(colleague, id, 'OPEN', { reason: '  ' })).toMatchObject({ status: 422, body: { missing: ['reason'] } });
    expect((await change(colleague, id, 'OPEN', { reason: 'Khách báo lỗi còn nguyên' })).status).toBe(200);

    const c = await read(id);
    expect(c).toMatchObject({ status: 'OPEN', ownerId: agent.memberId, resolution: null, cause: null, closedAt: null, closedInTime: null, warned: false, overdue: false, pausedMinutes: 0, reopenedCount: 1 });
    // The full time again, from now: no earlier than the same Case opened a moment ago was given.
    expect(Date.parse(c.dueAt)).toBeGreaterThanOrEqual(Date.parse(first.dueAt));
    expect(Date.parse(c.dueAt)).toBeGreaterThan(Date.now());
    const note = (await notesOf(id)).at(-1)!;
    expect(note.title).toBe('Trạng thái: Đã đóng → Mới mở');
    expect(note.body).toMatch(/Lý do mở lại: Khách báo lỗi còn nguyên[\s\S]*kết quả: Đã khắc phục; nguyên nhân: Lỗi hệ thống/);

    // The old openedAt does not make the new clock warn at once.
    await runScan();
    expect(await read(id)).toMatchObject({ warned: false, overdue: false });
    expect(await tasksOf(id)).toEqual([]);
  }, 90_000);

  it('goes to someone else when its owner is away, and to the Team lead\'s attention when nobody is free', async () => {
    const setAvailable = (name: string, available: boolean) => asAdmin('mutation($id:UUID!, $a:Boolean){ updateTeamMembership(id:$id, data:{ available: $a }){ id } }', { id: memberships[name], a: available });
    const [id, other] = [await newCase(), await newCase()];
    for (const c of [id, other]) await change(agent, c, 'CLOSED', CLOSING);
    try {
      await setAvailable('agent', false);
      expect((await change(teamLead, id, 'OPEN', { reason: 'Mở lại' })).status).toBe(200);
      expect(await read(id)).toMatchObject({ status: 'OPEN', ownerId: colleague.memberId });

      await setAvailable('colleague', false);
      expect((await change(teamLead, other, 'OPEN', { reason: 'Mở lại' })).status).toBe(200);
      const c = await read(other);
      expect(c.ownerId).toBeNull();
      expect(Date.parse(c.dueAt)).toBeGreaterThan(Date.now());
      expect(await tasksOf(other)).toEqual([{ title: `Phiếu chưa được phân công: Status ${run}`, assigneeId: teamLead.memberId }]);
    } finally {
      for (const name of ['agent', 'colleague']) await setAvailable(name, true);
    }
  }, 90_000);
});
