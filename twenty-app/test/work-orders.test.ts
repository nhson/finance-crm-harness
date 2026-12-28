import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isCardGone, isNewlyOverdue, urgentKey, WORK_ORDER_MOVES, workOrderDueAt } from '../src/logic/work-orders.ts';
import { addWorkingHours, calendarFromRecord } from '../src/logic/working-hours.ts';

const week = calendarFromRecord({
  timeZone: 'Asia/Ho_Chi_Minh',
  ...Object.fromEntries(['monday', 'tuesday', 'wednesday', 'thursday', 'friday'].flatMap((d) => [[`${d}Start`, '08:00'], [`${d}End`, '17:30']])),
});
const holidays = new Set(['2027-01-01']);
const working = (start: Date, hours: number) => addWorkingHours(start, hours, week, holidays);
const HOURS = { workOrderHours: 8, urgentHours: 1 };
const due = (raised: string, urgent: boolean) => workOrderDueAt(new Date(raised), urgent, HOURS, working).toISOString();

test('a Work order has its hours in working time: over a night, a weekend and a Holiday', () => {
  assert.equal(due('2027-01-04T08:00:00+07:00', false), new Date('2027-01-04T16:00:00+07:00').toISOString());
  assert.equal(due('2027-01-04T15:30:00+07:00', false), new Date('2027-01-05T14:00:00+07:00').toISOString());
  // Friday 1 January is a Holiday: from Thursday afternoon to Monday.
  assert.equal(due('2026-12-31T15:30:00+07:00', false), new Date('2027-01-04T14:00:00+07:00').toISOString());
});

test('an urgent one counts day and night, on a Sunday and a Holiday too', () => {
  for (const raised of ['2027-01-04T10:00:00+07:00', '2027-01-04T23:30:00+07:00', '2027-01-03T03:00:00+07:00', '2027-01-01T12:00:00+07:00']) {
    assert.equal(Date.parse(due(raised, true)) - Date.parse(raised), 3_600_000, raised);
  }
});

test('only a lost or stolen card is urgent, once per Case', () => {
  assert.deepEqual(['LOST', 'STOLEN', 'OTHER', null, undefined].map(isCardGone), [true, true, false, false, false]);
  assert.equal(urgentKey('a'), urgentKey('a'));
  assert.notEqual(urgentKey('a'), urgentKey('b'));
});

test('a finished Work order stays finished', () => {
  assert.deepEqual([WORK_ORDER_MOVES.DONE, WORK_ORDER_MOVES.CANCELLED], [[], []]);
});

test('overdue once, at the deadline, while it is still open', () => {
  const now = new Date('2027-01-04T10:00:00Z');
  const w = { status: 'OPEN', dueAt: now.toISOString(), overdue: false };
  assert.equal(isNewlyOverdue(w, now), true);
  assert.equal(isNewlyOverdue({ ...w, status: 'IN_PROGRESS' }, now), true);
  assert.equal(isNewlyOverdue(w, new Date(now.getTime() - 1)), false);
  assert.equal(isNewlyOverdue({ ...w, overdue: true }, now), false);
  assert.equal(isNewlyOverdue({ ...w, status: 'DONE' }, now), false);
  assert.equal(isNewlyOverdue({ ...w, dueAt: null }, now), false);
});
