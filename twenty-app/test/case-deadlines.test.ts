// Case deadlines (Phase 1a spec 5.7, acceptance B7): what the scheduled scan does to an open Case.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { caseAlert, warnAfterHours } from '../src/logic/case-deadlines.ts';

const NOW = new Date('2027-01-05T05:00:00.000Z');
const PAST = '2027-01-05T04:00:00.000Z';
const FUTURE = '2027-01-05T06:00:00.000Z';
const open = (over = {}) => ({ status: 'OPEN', dueAt: FUTURE, warnAt: new Date(PAST), warned: false, overdue: false, ...over });

test('past the warn-at time, a Case not yet warned is warned', () => {
  assert.equal(caseAlert(open(), NOW), 'warn');
});

test('a warned Case is not warned again', () => {
  assert.equal(caseAlert(open({ warned: true }), NOW), undefined);
});

test('before the warn-at time nothing happens; with no warn-at percentage there is no warning', () => {
  assert.equal(caseAlert(open({ warnAt: new Date(FUTURE) }), NOW), undefined);
  assert.equal(caseAlert(open({ warnAt: null }), NOW), undefined);
});

test('at the deadline a Case becomes overdue, warned or not, and only once', () => {
  assert.equal(caseAlert(open({ dueAt: NOW.toISOString() }), NOW), 'overdue');
  assert.equal(caseAlert(open({ dueAt: PAST, warned: true }), NOW), 'overdue');
  assert.equal(caseAlert(open({ dueAt: PAST, overdue: true }), NOW), undefined);
});

test('a closed Case, one waiting on the customer, or one with no deadline gets nothing', () => {
  assert.equal(caseAlert(open({ status: 'WAITING_ON_CUSTOMER', dueAt: PAST }), NOW), undefined);
  assert.equal(caseAlert(open({ status: 'CLOSED', dueAt: PAST }), NOW), undefined);
  assert.equal(caseAlert(open({ dueAt: null }), NOW), undefined);
});

test('the warning comes after the policy\'s percentage of its working hours', () => {
  assert.equal(warnAfterHours(40, 80), 32);
  // 10 of the 50 hours were paused: 80% of the other 40, and the pause on top.
  assert.equal(warnAfterHours(50, 80, 10), 42);
  assert.equal(warnAfterHours(8, null), null);
  assert.equal(warnAfterHours(8, 0), null);
});
