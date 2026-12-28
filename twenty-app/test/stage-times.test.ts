// When a deal reached each stage (Phase 1b spec 4.2, 5.8).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stageTimes } from '../src/logic/stage-times.ts';

const NOW = new Date('2027-01-05T03:00:00.000Z');
const AT = NOW.toISOString();
const EARLIER = '2027-01-02T03:00:00.000Z';

test('the new stage gets its time', () => {
  assert.deepEqual(stageTimes('NEW', 'CONTACTED', {}, NOW), { contactedAt: AT });
});

test('stages skipped on the way take the same time, and In assessment keeps none', () => {
  assert.deepEqual(stageTimes('NEW', 'APPLICATION', {}, NOW), { contactedAt: AT, qualifiedAt: AT, applicationAt: AT });
  assert.deepEqual(stageTimes('CONTACTED', 'IN_ASSESSMENT', {}, NOW), { qualifiedAt: AT, applicationAt: AT });
  assert.deepEqual(stageTimes('APPLICATION', 'IN_ASSESSMENT', {}, NOW), {});
});

test('a time is written once: moving back and forward again keeps the first', () => {
  assert.deepEqual(stageTimes('QUALIFIED', 'CONTACTED', { contactedAt: EARLIER, qualifiedAt: EARLIER }, NOW), {});
  assert.deepEqual(stageTimes('CONTACTED', 'APPLICATION', { contactedAt: EARLIER, qualifiedAt: EARLIER }, NOW), { applicationAt: AT });
});

test('a deal from before the times were kept gets none for the stages it had already reached', () => {
  assert.deepEqual(stageTimes('QUALIFIED', 'APPROVED', {}, NOW), { applicationAt: AT, approvedAt: AT });
});

test('Lost and Declined claim no other stage; Lost remembers where from, the last time', () => {
  assert.deepEqual(stageTimes('NEW', 'LOST', {}, NOW), { lostAt: AT, lostFromStage: 'NEW' });
  assert.deepEqual(stageTimes('QUALIFIED', 'LOST', { lostAt: EARLIER, lostFromStage: 'NEW' }, NOW), { lostFromStage: 'QUALIFIED' });
  assert.deepEqual(stageTimes('IN_ASSESSMENT', 'DECLINED', {}, NOW), { declinedAt: AT });
});

test('a lost deal taken up again counts on from the stage it was lost from', () => {
  assert.deepEqual(stageTimes('LOST', 'QUALIFIED', { lostAt: EARLIER, lostFromStage: 'NEW' }, NOW), { contactedAt: AT, qualifiedAt: AT });
  assert.deepEqual(stageTimes('LOST', 'APPLICATION', {}, NOW), { applicationAt: AT });
  assert.deepEqual(stageTimes('DECLINED', 'APPROVED', {}, NOW), { approvedAt: AT });
});

test('no move, no times', () => {
  assert.deepEqual(stageTimes('LOST', 'LOST', { lostFromStage: 'NEW' }, NOW), {});
});
