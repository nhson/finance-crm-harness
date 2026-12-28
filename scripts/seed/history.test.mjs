// The history for the reports (Phase 1b spec 7), checked without a stack.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { calendarFromRecord, workingHoursBetween } from '../../twenty-app/src/logic/working-hours.ts';
import { generateSeed } from './generate.mjs';
import { generateHistory, historyCustomers, idOf } from './history.mjs';

const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
const settings = {
  calendar: calendarFromRecord({ timeZone: 'Asia/Ho_Chi_Minh', ...Object.fromEntries(days.flatMap((d) => [[`${d}Start`, '08:00'], [`${d}End`, '17:00']])) }),
  holidays: new Set(['2026-11-24']),
  leadHours: { WEB_FORM: 2, HOTLINE: 1, REFERRAL: 4, PARTNER: 4 }, // Walk-in has no policy.
  caseHours: { ENQUIRY: 8, REQUEST: 16, CARD_REQUEST: 4, COMPLAINT: 24, DISPUTE: 40, HARDSHIP: 24 },
  workOrderHours: 8,
  urgentHours: 1,
};
const data = generateSeed({ seed: 2026, businessDate: '2026-12-03' });
const history = generateHistory({ seed: 2026, data, settings });
const { opportunities: deals, contactAttempts: calls, cases, workOrders } = history;
const END = Date.parse('2026-12-03T10:00:00Z');
const PATH = ['contactedAt', 'qualifiedAt', 'applicationAt', 'approvedAt', 'fundedAt'];
const callsOf = Map.groupBy(calls, (c) => c.deal);

describe('the history', () => {
  it('is the same every time, with fixed and unique ids', () => {
    assert.deepEqual(generateHistory({ seed: 2026, data, settings }), history);
    const ids = [...deals, ...calls, ...cases, ...workOrders].map((r) => r.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.match(idOf('x'), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('covers about three months, and nothing in it happened after the business day', () => {
    const created = deals.map((d) => Date.parse(d.createdAt));
    assert.ok(Math.min(...created) < END - 80 * 86_400_000);
    assert.equal(deals.length, 400);
    assert.ok(calls.length > 500 && cases.length > 150 && workOrders.length > 25, `${calls.length} calls, ${cases.length} Cases, ${workOrders.length} Work orders`);
    const happened = [
      ...deals.flatMap((d) => [d.createdAt, d.firstAssignedAt, d.firstContactAt, d.lostAt, d.declinedAt, ...PATH.map((f) => d[f])]),
      ...calls.map((c) => c.attemptedAt), ...cases.flatMap((c) => [c.openedAt, c.closedAt]), ...workOrders.map((w) => w.finishedAt),
    ];
    for (const at of happened.filter(Boolean)) assert.ok(Date.parse(at) <= END, at);
  });

  it('has every stage a report shows, and each deal reached them in order with none missing', () => {
    const stages = new Set(deals.map((d) => d.stage));
    for (const stage of ['CONTACTED', 'QUALIFIED', 'APPLICATION', 'IN_ASSESSMENT', 'APPROVED', 'FUNDED', 'DECLINED', 'LOST']) assert.ok(stages.has(stage), stage);
    for (const d of deals) {
      const times = PATH.map((f) => d[f]);
      const reached = times.filter(Boolean);
      assert.deepEqual(times.slice(0, reached.length), reached, d.requestId);
      assert.deepEqual([...reached].sort(), reached);
      assert.equal(d.stage === 'LOST', !!(d.lostAt && d.lostReason && d.lostFromStage));
    }
  });

  it('counts first contact as the App does: minutes in working hours, late when past the deadline', () => {
    for (const d of deals) {
      const [first] = callsOf.get(d.requestId) ?? [];
      assert.equal(d.firstContactAt, first?.attemptedAt);
      if (!first) continue;
      assert.equal(d.firstContactMinutes, Math.round(workingHoursBetween(new Date(d.firstAssignedAt), new Date(d.firstContactAt), settings.calendar, settings.holidays) * 60));
      if (d.source === 'WALK_IN') assert.equal(d.firstContactResult, undefined);
      else assert.equal(d.firstContactResult, d.firstContactMinutes > settings.leadHours[d.source] * 60 ? 'LATE' : 'IN_TIME', d.requestId);
      if (d.reassignedOnce) assert.equal(d.firstContactResult, 'LATE');
    }
    const late = deals.filter((d) => d.firstContactResult === 'LATE').length / deals.length;
    assert.ok(late > 0.08 && late < 0.25, `${late} late`);
  });

  it('keeps to customers no seeded Lead or Case uses, with no account the Funded scan could take', () => {
    const free = new Set(historyCustomers(data).map((c) => c.customer_id));
    assert.ok(free.size > 400);
    for (const r of [...deals, ...cases]) assert.ok(free.has(r.customer));
    const linked = deals.flatMap((d) => d.accountNo ?? []);
    assert.equal(new Set(linked).size, linked.length);
    assert.ok(linked.length > 0);
  });

  it('closes every Case after its Work order, in time or not by its own deadline', () => {
    const byId = new Map(cases.map((c) => [c.id, c]));
    for (const c of cases) assert.equal(c.closedInTime, c.closedAt <= c.dueAt);
    for (const w of workOrders) {
      const c = byId.get(w.case);
      assert.ok(w.createdAt >= c.openedAt && w.createdAt <= w.finishedAt && w.finishedAt <= c.closedAt, w.id);
    }
    assert.ok(cases.some((c) => c.reopenedCount) && cases.some((c) => c.pausedMinutes) && workOrders.some((w) => w.urgent));
  });
});
