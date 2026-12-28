// What a stage needs before an Opportunity may move to it (Phase 1a spec 5.4, ADR 0012).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { missingForStage, STAGE_ORDER } from '../src/logic/stage-rules.ts';

const deal = (over = {}) => ({ productType: null, amountMicros: null, lostReason: null, ...over });

test('New and Contacted need nothing', () => {
  assert.deepEqual(missingForStage('NEW', deal()), []);
  assert.deepEqual(missingForStage('CONTACTED', deal()), []);
});

test('Qualified and every later stage up to Funded need the product type and the amount', () => {
  for (const stage of ['QUALIFIED', 'APPLICATION', 'IN_ASSESSMENT', 'APPROVED', 'DECLINED', 'FUNDED']) {
    assert.deepEqual(missingForStage(stage, deal()), ['productType', 'amount'], stage);
    assert.deepEqual(missingForStage(stage, deal({ productType: 'LOAN' })), ['amount'], stage);
    assert.deepEqual(missingForStage(stage, deal({ productType: 'LOAN', amountMicros: 1 })), [], stage);
  }
});

test('an amount of zero counts as missing', () => {
  assert.deepEqual(missingForStage('QUALIFIED', deal({ productType: 'CARD', amountMicros: 0 })), ['amount']);
});

test('Lost needs only a reason', () => {
  assert.deepEqual(missingForStage('LOST', deal()), ['lostReason']);
  assert.deepEqual(missingForStage('LOST', deal({ lostReason: 'OTHER' })), []);
});

test('an unknown stage is refused', () => {
  assert.throws(() => missingForStage('WON', deal()), /stage/);
});

test('the stages are in pipeline order', () => {
  assert.deepEqual(STAGE_ORDER, ['NEW', 'CONTACTED', 'QUALIFIED', 'APPLICATION', 'IN_ASSESSMENT', 'APPROVED', 'DECLINED', 'FUNDED', 'LOST']);
});
