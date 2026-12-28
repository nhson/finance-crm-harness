// Working-hours arithmetic (Phase 1a spec 5, acceptance B2): deadlines count only the Working
// calendar's open hours, skipping nights, closed days and Holidays, in the calendar's time zone.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addWorkingHours, calendarFromRecord, workingHoursBetween, type WorkingCalendar } from '../src/logic/working-hours.ts';

// Mon to Fri 08:00 to 17:30 in Vietnam (UTC+7, no daylight saving), as the placeholder calendar.
const VN: WorkingCalendar = calendarFromRecord({
  timeZone: 'Asia/Ho_Chi_Minh',
  mondayStart: '08:00', mondayEnd: '17:30',
  tuesdayStart: '08:00', tuesdayEnd: '17:30',
  wednesdayStart: '08:00', wednesdayEnd: '17:30',
  thursdayStart: '08:00', thursdayEnd: '17:30',
  fridayStart: '08:00', fridayEnd: '17:30',
  saturdayStart: null, saturdayEnd: null,
  sundayStart: null, sundayEnd: null,
});
const none = new Set<string>();
// A local Vietnam time, written as it would be read off a wall clock.
const vn = (local: string) => new Date(`${local}+07:00`);
const add = (start: string, hours: number, holidays = none, calendar = VN) => addWorkingHours(vn(start), hours, calendar, holidays).toISOString();

// 2027-01-04 is a Monday.
test('inside one working day', () => {
  assert.equal(add('2027-01-04T09:00:00', 2), vn('2027-01-04T11:00:00').toISOString());
});

test('ending exactly at closing time stays on that day', () => {
  assert.equal(add('2027-01-04T15:30:00', 2), vn('2027-01-04T17:30:00').toISOString());
});

test('across a night', () => {
  // 1 h left on Monday (16:30 to 17:30), 1 h more from Tuesday 08:00.
  assert.equal(add('2027-01-04T16:30:00', 2), vn('2027-01-05T09:00:00').toISOString());
});

test('across a weekend', () => {
  // Friday 2027-01-08 16:30: 1 h on Friday, the rest from Monday 2027-01-11 08:00.
  assert.equal(add('2027-01-08T16:30:00', 4), vn('2027-01-11T11:00:00').toISOString());
});

test('starting before opening counts from opening', () => {
  assert.equal(add('2027-01-04T06:15:00', 1), vn('2027-01-04T09:00:00').toISOString());
});

test('starting after closing counts from the next opening', () => {
  assert.equal(add('2027-01-04T20:00:00', 1), vn('2027-01-05T09:00:00').toISOString());
});

test('starting on a closed day counts from the next working day', () => {
  // Saturday 2027-01-09 10:00 → Monday 2027-01-11 08:00 + 2 h.
  assert.equal(add('2027-01-09T10:00:00', 2), vn('2027-01-11T10:00:00').toISOString());
});

test('skips a Holiday', () => {
  // Thursday 2027-04-29 17:00, Friday 2027-04-30 a Holiday: 0.5 h Thursday, 1.5 h from Monday 2027-05-03.
  const holidays = new Set(['2027-04-30']);
  assert.equal(add('2027-04-29T17:00:00', 2, holidays), vn('2027-05-03T09:30:00').toISOString());
});

test('skips several Holidays in a row, as at Tết', () => {
  const tet = new Set(['2027-02-05', '2027-02-08', '2027-02-09', '2027-02-10', '2027-02-11']);
  // Thursday 2027-02-04 17:00: 0.5 h, then nothing until Friday 2027-02-12 08:00.
  assert.equal(add('2027-02-04T17:00:00', 8, tet), vn('2027-02-12T15:30:00').toISOString());
});

test('more hours than a working day spans several days', () => {
  // 40 h from Monday 08:00 is 4 full days (9.5 h each = 38 h) and 2 h on Friday.
  assert.equal(add('2027-01-04T08:00:00', 40), vn('2027-01-08T10:00:00').toISOString());
});

test('fractions of an hour, down to a working minute (the e2e test policy)', () => {
  assert.equal(add('2027-01-04T09:00:00', 1 / 60), vn('2027-01-04T09:01:00').toISOString());
  assert.equal(add('2027-01-04T17:29:30', 1 / 60), vn('2027-01-05T08:00:30').toISOString());
});

test('zero hours from inside working time is now; from outside it is the next opening', () => {
  assert.equal(add('2027-01-04T10:00:00', 0), vn('2027-01-04T10:00:00').toISOString());
  assert.equal(add('2027-01-09T10:00:00', 0), vn('2027-01-11T08:00:00').toISOString());
});

test('the time zone of the calendar is used, not the server’s', () => {
  // 01:00 UTC on Monday is 08:00 in Vietnam; in UTC it would be outside hours.
  assert.equal(addWorkingHours(new Date('2027-01-04T01:00:00Z'), 1, VN, none).toISOString(), '2027-01-04T02:00:00.000Z');
  // The same calendar in Europe/London starts at 08:00 UTC in winter.
  const london = { ...VN, timeZone: 'Europe/London' };
  assert.equal(addWorkingHours(new Date('2027-01-04T01:00:00Z'), 1, london, none).toISOString(), '2027-01-04T09:00:00.000Z');
});

test('a calendar with daylight saving keeps local opening hours across the change', () => {
  // Europe/London moves to UTC+1 on 2027-03-28. Friday 26 March 17:00 local + 1 h → Monday 29 March 08:30 local (07:30 UTC).
  const london = { ...VN, timeZone: 'Europe/London' };
  assert.equal(addWorkingHours(new Date('2027-03-26T17:00:00Z'), 1, london, none).toISOString(), '2027-03-29T07:30:00.000Z');
});

test('a calendar with no working day is refused, not looped over forever', () => {
  const closed = calendarFromRecord({ timeZone: 'Asia/Ho_Chi_Minh' });
  assert.throws(() => addWorkingHours(vn('2027-01-04T09:00:00'), 1, closed, none), /no working hours/);
});

test('a malformed time is refused with the field named', () => {
  assert.throws(() => calendarFromRecord({ timeZone: 'Asia/Ho_Chi_Minh', mondayStart: '8am', mondayEnd: '17:30' }), /mondayStart/);
  assert.throws(() => calendarFromRecord({ timeZone: 'Asia/Ho_Chi_Minh', mondayStart: '18:00', mondayEnd: '17:30' }), /monday/);
});

test('a day with only a start or only an end is refused', () => {
  assert.throws(() => calendarFromRecord({ timeZone: 'Asia/Ho_Chi_Minh', mondayStart: '08:00' }), /monday/);
});

// The working time between two moments (spec 5.7: the warning falls at a share of a Case's time).
const between = (from: string, to: string, holidays = none) => workingHoursBetween(vn(from), vn(to), VN, holidays);

test('working hours between two moments in one day', () => {
  assert.equal(between('2027-01-04T09:00:00', '2027-01-04T11:30:00'), 2.5);
});

test('working hours between two moments skip nights, weekends and Holidays', () => {
  assert.equal(between('2027-01-04T16:30:00', '2027-01-05T09:00:00'), 2);
  assert.equal(between('2027-01-08T16:30:00', '2027-01-11T09:00:00'), 2);
  assert.equal(between('2027-01-04T16:30:00', '2027-01-06T09:00:00', new Set(['2027-01-05'])), 2);
});

test('working hours between: none outside hours, none backwards, and the inverse of adding', () => {
  assert.equal(between('2027-01-04T18:00:00', '2027-01-04T23:00:00'), 0);
  assert.equal(between('2027-01-05T09:00:00', '2027-01-04T09:00:00'), 0);
  const start = vn('2027-01-07T15:10:00');
  assert.equal(workingHoursBetween(start, addWorkingHours(start, 13.25, VN, none), VN, none), 13.25);
});
