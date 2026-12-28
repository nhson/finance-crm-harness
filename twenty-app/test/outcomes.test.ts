// The effect of each Contact attempt outcome on its Opportunity (Phase 1a spec 5.3, acceptance B4).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { outcomeEffect } from '../src/logic/outcomes.ts';

const lead = (over = {}) => ({ stage: 'NEW', failedAttempts: 0, ...over });
const CALLBACK = '2027-01-05T03:00:00.000Z';

test('every outcome clears the first-contact deadline', () => {
  for (const outcome of ['NO_ANSWER', 'WRONG_NUMBER', 'CALL_BACK', 'NOT_INTERESTED', 'QUALIFIED'] as const) {
    assert.equal(outcomeEffect(lead(), { outcome, callbackAt: CALLBACK }, 3).update.firstContactDueAt, null, outcome);
  }
});

test('No answer and Wrong number count a failed attempt and clear the next action', () => {
  for (const outcome of ['NO_ANSWER', 'WRONG_NUMBER'] as const) {
    const { update, task } = outcomeEffect(lead({ failedAttempts: 1 }), { outcome, callbackAt: null }, 3);
    assert.deepEqual(update, { firstContactDueAt: null, failedAttempts: 2, nextActionAt: null });
    assert.equal(task, undefined);
  }
});

test('the failed attempt that reaches the limit closes the Lead as Lost, Unreachable', () => {
  const { update } = outcomeEffect(lead({ stage: 'CONTACTED', failedAttempts: 2 }), { outcome: 'NO_ANSWER', callbackAt: null }, 3);
  assert.deepEqual(update, { firstContactDueAt: null, failedAttempts: 3, nextActionAt: null, stage: 'LOST', lostReason: 'UNREACHABLE' });
});

test('Call back moves New to Contacted, sets the next action to the callback time, and tasks the owner then', () => {
  const { update, task } = outcomeEffect(lead(), { outcome: 'CALL_BACK', callbackAt: CALLBACK }, 3);
  assert.deepEqual(update, { firstContactDueAt: null, stage: 'CONTACTED', nextActionAt: CALLBACK });
  assert.deepEqual(task, { kind: 'callback', dueAt: CALLBACK });
});

test('Call back without a time: Contacted, and the officer is asked to set one', () => {
  const { update, task } = outcomeEffect(lead(), { outcome: 'CALL_BACK', callbackAt: null }, 3);
  assert.deepEqual(update, { firstContactDueAt: null, stage: 'CONTACTED' });
  assert.deepEqual(task, { kind: 'missing-callback-time' });
});

test('Not interested closes the Lead as Lost, Not interested', () => {
  const { update } = outcomeEffect(lead(), { outcome: 'NOT_INTERESTED', callbackAt: null }, 3);
  assert.deepEqual(update, { firstContactDueAt: null, stage: 'LOST', lostReason: 'NOT_INTERESTED', nextActionAt: null });
});

test('Qualified moves New to Contacted and asks for Move stage to Qualified', () => {
  const { update, task } = outcomeEffect(lead(), { outcome: 'QUALIFIED', callbackAt: null }, 3);
  assert.deepEqual(update, { firstContactDueAt: null, stage: 'CONTACTED', nextActionAt: null });
  assert.deepEqual(task, { kind: 'move-to-qualified' });
});

test('a stage past Contacted is never moved back by Call back or Qualified', () => {
  assert.equal(outcomeEffect(lead({ stage: 'APPLICATION' }), { outcome: 'CALL_BACK', callbackAt: CALLBACK }, 3).update.stage, undefined);
  assert.equal(outcomeEffect(lead({ stage: 'QUALIFIED' }), { outcome: 'QUALIFIED', callbackAt: null }, 3).update.stage, undefined);
});

test('a closed deal (Lost, Funded, Declined) is not changed, beyond its deadline', () => {
  for (const stage of ['LOST', 'FUNDED', 'DECLINED']) {
    const { update, task } = outcomeEffect(lead({ stage, failedAttempts: 5 }), { outcome: 'NO_ANSWER', callbackAt: null }, 3);
    assert.deepEqual(update, { firstContactDueAt: null }, stage);
    assert.equal(task, undefined);
  }
});

test('a missing failed-attempt count starts at zero; a limit under one counts as one', () => {
  assert.equal(outcomeEffect({ stage: 'NEW', failedAttempts: null }, { outcome: 'NO_ANSWER', callbackAt: null }, 3).update.failedAttempts, 1);
  assert.equal(outcomeEffect(lead(), { outcome: 'NO_ANSWER', callbackAt: null }, 0).update.stage, 'LOST');
});
