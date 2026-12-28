// Time to first contact (Phase 1b spec 4.2, 5.8).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assignment, firstContact, type FirstContact } from '../src/logic/first-contact.ts';

const ASSIGNED = '2027-01-05T02:00:00.000Z';
const DUE = '2027-01-05T04:00:00.000Z';
const lead = (over: Partial<FirstContact> = {}): FirstContact => ({ firstAssignedAt: ASSIGNED, firstContactAt: null, firstContactDueAt: DUE, firstContactResult: 'WAITING', ...over });
const minutes = (from: Date, to: Date) => Math.max(0, (to.getTime() - from.getTime()) / 60_000);

test('the first owner starts the count; a deadline makes the Lead Waiting', () => {
  const at = new Date(ASSIGNED);
  const fresh = { ownerId: null, firstAssignedAt: null, firstContactAt: null };
  assert.deepEqual(assignment(fresh, at, DUE), { firstAssignedAt: ASSIGNED, firstContactResult: 'WAITING' });
  assert.deepEqual(assignment(fresh, at, null), { firstAssignedAt: ASSIGNED });
  assert.deepEqual(assignment({ ...fresh, firstContactAt: ASSIGNED }, at, DUE), { firstAssignedAt: ASSIGNED });
});

test('a later owner does not move the first assignment, nor invent one for an older Lead', () => {
  const at = new Date(DUE);
  assert.deepEqual(assignment({ ownerId: null, firstAssignedAt: ASSIGNED, firstContactAt: null }, at, null), {});
  assert.deepEqual(assignment({ ownerId: 'someone', firstAssignedAt: null, firstContactAt: null }, at, null), {});
});

test('a call by the deadline is in time, one after it late', () => {
  assert.deepEqual(firstContact(lead(), DUE, minutes), { firstContactAt: DUE, firstContactMinutes: 120, firstContactResult: 'IN_TIME' });
  assert.deepEqual(firstContact(lead(), '2027-01-05T04:00:01.000Z', minutes), { firstContactAt: '2027-01-05T04:00:01.000Z', firstContactMinutes: 120, firstContactResult: 'LATE' });
});

test('a Lead reassigned for a missed deadline stays Late, even when the new owner calls in time', () => {
  const answer = firstContact(lead({ firstContactResult: 'LATE' }), '2027-01-05T03:00:00.000Z', minutes);
  assert.deepEqual(answer, { firstContactAt: '2027-01-05T03:00:00.000Z', firstContactMinutes: 60 });
});

test('only the first attempt counts', () => {
  assert.deepEqual(firstContact(lead({ firstContactAt: ASSIGNED, firstContactResult: 'IN_TIME' }), DUE, minutes), {});
});

test('no deadline gives no result; no assignment or calendar gives no minutes', () => {
  assert.deepEqual(firstContact(lead({ firstContactDueAt: null, firstContactResult: null }), DUE, minutes), { firstContactAt: DUE, firstContactMinutes: 120 });
  assert.deepEqual(firstContact(lead({ firstAssignedAt: null }), DUE, minutes), { firstContactAt: DUE, firstContactResult: 'IN_TIME' });
  assert.deepEqual(firstContact(lead(), DUE), { firstContactAt: DUE, firstContactResult: 'IN_TIME' });
});
