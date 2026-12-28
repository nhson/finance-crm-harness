// Changing a Case's status (Phase 1b spec 5.5, acceptance C7, C8): the moves, what they need, the clock.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CASE_MOVES, inTime, neededFor, resumeClock } from '../src/logic/case-status.ts';
import { addWorkingHours, calendarFromRecord, workingHoursBetween } from '../src/logic/working-hours.ts';

// Monday to Friday, 08:00 to 17:30 in Vietnam (UTC+7), as the placeholder calendar. Friday 1 January
// 2027 is a Holiday.
const week = Object.fromEntries(['monday', 'tuesday', 'wednesday', 'thursday', 'friday'].flatMap((d) => [[`${d}Start`, '08:00'], [`${d}End`, '17:30']]));
const calendar = calendarFromRecord({ timeZone: 'Asia/Ho_Chi_Minh', ...week });
const holidays = new Set(['2027-01-01']);
const time = {
  add: (start: Date, hours: number) => addWorkingHours(start, hours, calendar, holidays),
  between: (start: Date, end: Date) => workingHoursBetween(start, end, calendar, holidays),
};
/** Local Vietnam time, e.g. '2027-01-04 09:00'. */
const at = (local: string) => new Date(`${local.replace(' ', 'T')}:00+07:00`);
const resume = (pausedAt: string, now: string, dueAt: string | null, pausedMinutes = 0) =>
  resumeClock({ dueAt: dueAt && at(dueAt).toISOString(), pausedAt: at(pausedAt).toISOString(), pausedMinutes }, at(now), time);

test('each status offers only its own moves; Closed can only be reopened', () => {
  assert.deepEqual(CASE_MOVES, {
    OPEN: ['IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'CLOSED'],
    IN_PROGRESS: ['WAITING_ON_CUSTOMER', 'CLOSED'],
    WAITING_ON_CUSTOMER: ['IN_PROGRESS', 'CLOSED'],
    WAITING_ON_BACK_OFFICE: ['IN_PROGRESS', 'CLOSED'],
    CLOSED: ['OPEN'],
  });
});

test('closing needs a resolution and a cause, reopening a reason, the rest nothing', () => {
  assert.deepEqual(neededFor('IN_PROGRESS', 'CLOSED'), ['resolution', 'cause']);
  assert.deepEqual(neededFor('CLOSED', 'OPEN'), ['reason']);
  assert.deepEqual(neededFor('OPEN', 'WAITING_ON_CUSTOMER'), []);
});

test('a pause within a day moves the deadline by as long', () => {
  // Tuesday 5 January 2027.
  assert.deepEqual(resume('2027-01-05 09:00', '2027-01-05 11:30', '2027-01-05 14:00', 10), {
    dueAt: at('2027-01-05 16:30').toISOString(),
    pausedAt: null,
    pausedMinutes: 160,
  });
});

test('a pause across a night counts working time only, and so does the moved deadline', () => {
  // Paused 16:30 to 09:00: 1 h + 1 h. Due 16:30 the next day: 1 h that day, 1 h the day after.
  assert.equal(resume('2027-01-05 16:30', '2027-01-06 09:00', '2027-01-06 16:30').dueAt, at('2027-01-07 09:00').toISOString());
});

test('a pause across a Holiday and a weekend counts neither', () => {
  // Thursday 31 December 16:30 to Monday 4 January 10:00: 1 h + 2 h.
  const c = resume('2026-12-31 16:30', '2027-01-04 10:00', '2027-01-04 12:00');
  assert.equal(c.dueAt, at('2027-01-04 15:00').toISOString());
  assert.equal(c.pausedMinutes, 180);
});

test('a pause that starts or ends outside working hours counts from the opening, or to the closing', () => {
  assert.equal(resume('2027-01-05 20:00', '2027-01-06 09:00', '2027-01-06 12:00').dueAt, at('2027-01-06 13:00').toISOString());
  assert.equal(resume('2027-01-05 16:30', '2027-01-05 22:00', '2027-01-06 12:00').dueAt, at('2027-01-06 13:00').toISOString());
});

test('a pause wholly outside working hours leaves the deadline exactly where it was, even at closing time', () => {
  const c = resume('2027-01-05 18:00', '2027-01-06 07:00', '2027-01-06 17:30');
  assert.equal(c.dueAt, at('2027-01-06 17:30').toISOString());
  assert.equal(c.pausedMinutes, 0);
});

test('a Case late when it was paused is as late when it resumes', () => {
  // One hour late at 11:00, one hour late at 15:00.
  assert.equal(resume('2027-01-05 11:00', '2027-01-05 15:00', '2027-01-05 10:00').dueAt, at('2027-01-05 14:00').toISOString());
});

test('with no deadline, or no known start of the pause, nothing moves', () => {
  assert.equal(resume('2027-01-05 09:00', '2027-01-05 11:00', null).dueAt, null);
  const due = at('2027-01-05 14:00').toISOString();
  assert.deepEqual(resumeClock({ dueAt: due, pausedAt: null, pausedMinutes: null }, at('2027-01-05 11:00'), time), { dueAt: due, pausedAt: null, pausedMinutes: 0 });
});

test('closed at the deadline is in time, after it is not, without one it is neither', () => {
  const due = '2027-01-05T07:00:00.000Z';
  assert.equal(inTime(due, new Date(due)), true);
  assert.equal(inTime(due, new Date(Date.parse(due) + 1)), false);
  assert.equal(inTime(null, new Date(due)), null);
});
