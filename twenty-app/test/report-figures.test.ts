// The Sales and Service reports' figures (Phase 1b spec 5.8).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { closedCases, firstContact, funnel, importPool, lostDeals, openCases, officerActivity, officerTotals, periodOf, pieces, type ReportDeal } from '../src/logic/report-figures.ts';

const AT = '2027-01-05T03:00:00.000Z';
const deal = (over: Partial<ReportDeal> = {}): ReportDeal => ({
  createdAt: AT, stage: 'NEW', source: 'WEB_FORM', ownerId: 'a', leadImportId: null, inImportPool: false, firstAssignedAt: null, firstContactAt: null, firstContactMinutes: null,
  firstContactResult: null, contactedAt: null, qualifiedAt: null, applicationAt: null, approvedAt: null, fundedAt: null, lostReason: null, lostFromStage: null, ...over,
});
const called = (minutes: number, result: string | null, over: Partial<ReportDeal> = {}) =>
  deal({ firstAssignedAt: AT, firstContactAt: AT, firstContactMinutes: minutes, firstContactResult: result, ...over });

test('a period is whole days in Vietnam, both ends included, up to a year', () => {
  assert.deepEqual(periodOf('2027-01-05', '2027-01-05'), { from: new Date('2027-01-04T17:00:00Z'), to: new Date('2027-01-05T17:00:00Z') });
  assert.ok(periodOf('2027-01-01', '2028-01-01'));
  for (const [from, to] of [['2027-01-01', '2028-01-02'], ['2027-01-02', '2027-01-01'], ['2027-02-30', '2027-03-01'], ['', '2027-01-01'], [undefined, null], ['2027-13-01', '2027-13-02']]) {
    assert.equal(periodOf(from, to), undefined, `${from} ${to}`);
  }
});

test('the pieces of a period meet, with nothing left out or read twice', () => {
  const period = periodOf('2027-01-01', '2027-03-15')!;
  const parts = pieces(period);
  assert.equal(parts.length, 3);
  assert.deepEqual([parts[0]!.from, parts.at(-1)!.to], [period.from, period.to]);
  parts.slice(1).forEach((p, i) => assert.deepEqual(p.from, parts[i]!.to));
});

test('funnel: a skipped stage counts as reached, and so does the stage a deal without times is at', () => {
  const rows = funnel([
    deal(),
    deal({ stage: 'LOST', contactedAt: AT }),
    deal({ stage: 'APPLICATION', applicationAt: AT }), // Contacted and Qualified have no time.
    deal({ stage: 'IN_ASSESSMENT' }), // From before the times were kept.
    deal({ stage: 'CONTACTED', contactedAt: AT, qualifiedAt: AT }), // Moved back.
    deal({ stage: 'FUNDED', fundedAt: AT }),
  ]);
  assert.deepEqual(rows.map((r) => [r.stage, r.reached]), [['NEW', 6], ['CONTACTED', 5], ['QUALIFIED', 4], ['APPLICATION', 3], ['APPROVED', 1], ['FUNDED', 1]]);
  assert.deepEqual(rows.map((r) => r.ofPrevious), [null, 83, 80, 75, 33, 100]);
  assert.deepEqual(rows.map((r) => r.ofCreated), [100, 83, 67, 50, 17, 17]);
});

test('no Leads, or none that got anywhere: zeros, and no share of nothing', () => {
  assert.deepEqual(funnel([]).map((r) => [r.reached, r.ofPrevious, r.ofCreated]), Array(6).fill([0, null, null]));
  assert.deepEqual(funnel([deal(), deal({ stage: 'LOST' })]).map((r) => [r.reached, r.ofPrevious]), [[2, null], [0, 0], [0, null], [0, null], [0, null], [0, null]]);
  assert.deepEqual(firstContact([]), { total: { source: null, assigned: 0, called: 0, medianMinutes: null, inTime: 0, late: 0, inTimeShare: null }, bySource: [] });
  assert.deepEqual(importPool([]), { imported: 0, handedOut: 0, medianHours: null, waiting: 0 });
  assert.deepEqual(lostDeals([]), { total: 0, stages: [], rows: [] });
  assert.deepEqual(officerActivity([], []), []);
});

test('first contact: late counts before anyone has called; waiting and no deadline count in neither', () => {
  const { total, bySource } = firstContact([
    called(10, 'IN_TIME'), called(30, 'IN_TIME'), called(200, 'LATE'),
    deal({ firstAssignedAt: AT, firstContactResult: 'LATE' }),
    deal({ firstAssignedAt: AT, firstContactResult: 'WAITING' }),
    called(50, null, { source: 'WALK_IN' }),
    deal(), // Never assigned.
  ]);
  assert.deepEqual(total, { source: null, assigned: 6, called: 4, medianMinutes: 40, inTime: 2, late: 2, inTimeShare: 50 });
  assert.deepEqual(bySource.map((r) => [r.source, r.assigned, r.medianMinutes, r.inTimeShare]), [['WEB_FORM', 5, 30, 50], ['WALK_IN', 1, 50, null]]);
});

test('import pool: hours from the import to the first owner, and those still waiting', () => {
  const imported = (over: Partial<ReportDeal>) => deal({ leadImportId: 'i', ownerId: null, ...over });
  assert.deepEqual(
    importPool([
      imported({ firstAssignedAt: '2027-01-05T05:00:00.000Z', ownerId: 'a' }),
      imported({ firstAssignedAt: '2027-01-06T03:00:00.000Z', ownerId: 'a' }),
      imported({ inImportPool: true }), imported({ inImportPool: true, stage: 'LOST' }), deal(),
    ]),
    { imported: 4, handedOut: 2, medianHours: 13, waiting: 1 },
  );
});

test('lost deals: only those lost now, by reason and stage, with an unknown stage kept', () => {
  const lost = (lostReason: string, lostFromStage: string | null) => deal({ stage: 'LOST', lostReason, lostFromStage });
  assert.deepEqual(lostDeals([lost('OTHER', null), lost('UNREACHABLE', 'NEW'), lost('UNREACHABLE', 'CONTACTED'), deal({ lostReason: 'OTHER', lostFromStage: 'NEW' })]), {
    total: 3,
    stages: ['NEW', 'CONTACTED', 'UNKNOWN'],
    rows: [
      { reason: 'UNREACHABLE', total: 2, byStage: { NEW: 1, CONTACTED: 1, UNKNOWN: 0 } },
      { reason: 'OTHER', total: 1, byStage: { NEW: 0, CONTACTED: 0, UNKNOWN: 1 } },
    ],
  });
});

test('activity: by the day in Vietnam, the latest first, and added up per officer', () => {
  const rows = officerActivity(
    [
      { attemptedAt: '2027-01-05T16:59:00.000Z', agentId: 'a', outcome: 'NO_ANSWER' },
      { attemptedAt: '2027-01-05T17:00:00.000Z', agentId: 'a', outcome: 'CALL_BACK' }, // Already the 6th.
      { attemptedAt: AT, agentId: 'a', outcome: 'QUALIFIED' },
      { attemptedAt: AT, agentId: 'b', outcome: 'WRONG_NUMBER' },
    ],
    [{ qualifiedAt: AT, ownerId: 'b' }],
  );
  assert.deepEqual(rows, [
    { officerId: 'a', day: '2027-01-06', attempts: 1, reached: 1, qualified: 0 },
    { officerId: 'a', day: '2027-01-05', attempts: 2, reached: 1, qualified: 0 },
    { officerId: 'b', day: '2027-01-05', attempts: 1, reached: 0, qualified: 1 },
  ]);
  assert.deepEqual(officerTotals(rows), [{ officerId: 'a', attempts: 3, reached: 2, qualified: 0 }, { officerId: 'b', attempts: 1, reached: 0, qualified: 1 }]);
});

test('closed Cases: by type and owner; one with no deadline counts in neither share', () => {
  const c = (caseType: string, ownerId: string | null, closedInTime: boolean | null) => ({ caseType, ownerId, closedInTime });
  const figures = closedCases([c('ENQUIRY', 'a', true), c('ENQUIRY', 'b', false), c('ENQUIRY', 'a', null), c('COMPLAINT', 'a', true)]);
  assert.deepEqual(figures.total, { closed: 4, inTime: 2, late: 1, noDeadline: 1, inTimeShare: 67 });
  assert.deepEqual(figures.byType.map((r) => [r.caseType, r.closed, r.inTimeShare]), [['ENQUIRY', 3, 50], ['COMPLAINT', 1, 100]]);
  assert.deepEqual(figures.byOwner.map((r) => [r.ownerId, r.closed, r.late]), [['a', 3, 0], ['b', 1, 1]]);
  assert.deepEqual(closedCases([]), { total: { closed: 0, inTime: 0, late: 0, noDeadline: 0, inTimeShare: null }, byType: [], byOwner: [] });
});

test('open Cases: each age starts at its own day, and those with no owner come first', () => {
  const now = new Date('2027-01-31T00:00:00Z');
  const c = (days: number, ownerId: string | null = 'a', status = 'OPEN') => ({ openedAt: new Date(now.getTime() - days * 86_400_000).toISOString(), ownerId, status });
  const { total, byOwner } = openCases([c(-0.1), c(0.99), c(1), c(3), c(6.9), c(7), c(30, 'a', 'WAITING_ON_BACK_OFFICE'), c(400, null)], now);
  assert.deepEqual(total, { open: 8, byAge: [2, 1, 2, 1, 2], waitingOnBackOffice: 1 });
  assert.deepEqual(byOwner.map((r) => [r.ownerId, r.open]), [[null, 1], ['a', 7]]);
  assert.deepEqual(openCases([], now), { total: { open: 0, byAge: [0, 0, 0, 0, 0], waitingOnBackOffice: 0 }, byOwner: [] });
});
