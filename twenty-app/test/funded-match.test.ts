// Which new account funds which deal (Phase 1b spec 5.7, ADR 0020).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fits, planFunded } from '../src/logic/funded-match.ts';

const deal = (id: string, over = {}) => ({ id, personId: 'lan', productType: 'LOAN', createdAt: '2027-01-04T03:00:00.000Z', reviewAsked: false, ...over });
const account = (id: string, over = {}) => ({ id, holderId: 'lan', productType: 'LOAN', openedDate: '2027-01-10', linked: false, ...over });
const outline = (plan: ReturnType<typeof planFunded>) => ({
  link: plan.link.map((l) => [l.deal.id, l.accountId]),
  ask: plan.ask.map((a) => [a.deals.map((d) => d.id), a.accounts]),
  settled: plan.settled.map((d) => d.id),
});
const NOTHING = { link: [], ask: [], settled: [] };

test('one deal and one account belong together', () => {
  assert.deepEqual(outline(planFunded([deal('d1')], [account('a1')])), { ...NOTHING, link: [['d1', 'a1']] });
});

test('several deals and one account: a manager chooses', () => {
  assert.deepEqual(outline(planFunded([deal('d1'), deal('d2')], [account('a1')])), { ...NOTHING, ask: [[['d1', 'd2'], 1]] });
});

test('one deal and several accounts: a manager chooses', () => {
  assert.deepEqual(outline(planFunded([deal('d1')], [account('a1'), account('a2')])), { ...NOTHING, ask: [[['d1'], 2]] });
});

test('two deals and two accounts are one question, even when a later account fits both', () => {
  const later = deal('d2', { createdAt: '2027-01-12T03:00:00.000Z' });
  assert.deepEqual(outline(planFunded([deal('d1'), later], [account('a1'), account('a2', { openedDate: '2027-01-15' })])), { ...NOTHING, ask: [[['d1', 'd2'], 2]] });
});

test('an account opened before the deal is not its account; one opened the same day is', () => {
  assert.deepEqual(outline(planFunded([deal('d1')], [account('a1', { openedDate: '2027-01-03' })])), NOTHING);
  assert.equal(fits(deal('d1'), account('a1', { openedDate: '2027-01-04' })), true);
});

test('the day is counted in Vietnam', () => {
  // 01:00 on the 5th in Vietnam.
  const night = deal('d1', { createdAt: '2027-01-04T18:00:00.000Z' });
  assert.equal(fits(night, account('a1', { openedDate: '2027-01-04' })), false);
  assert.equal(fits(night, account('a1', { openedDate: '2027-01-05' })), true);
});

test('a deal created after the account does not make the older one doubtful', () => {
  const later = deal('d2', { createdAt: '2027-01-12T03:00:00.000Z' });
  assert.deepEqual(outline(planFunded([deal('d1'), later], [account('a1')])), { ...NOTHING, link: [['d1', 'a1']] });
});

test('an account already linked, of another product, of another Person or with no opened date is left out', () => {
  for (const over of [{ linked: true }, { productType: 'CARD' }, { holderId: 'minh' }, { openedDate: null }]) {
    assert.deepEqual(outline(planFunded([deal('d1')], [account('a1', over)])), NOTHING, JSON.stringify(over));
  }
  assert.deepEqual(outline(planFunded([deal('d1')], [account('a1', { linked: true }), account('a2')])).link, [['d1', 'a2']]);
});

test('a loan and a card of one Person are matched apart', () => {
  const plan = planFunded([deal('d1'), deal('d2', { productType: 'CARD' })], [account('a1'), account('a2', { productType: 'CARD' })]);
  assert.deepEqual(outline(plan).link, [['d1', 'a1'], ['d2', 'a2']]);
});

test('a manager is asked once, and again only when a new deal joins', () => {
  const asked = { reviewAsked: true };
  assert.deepEqual(outline(planFunded([deal('d1', asked), deal('d2', asked)], [account('a1')])), NOTHING);
  assert.deepEqual(outline(planFunded([deal('d1', asked), deal('d2')], [account('a1')])).ask, [[['d1', 'd2'], 1]]);
});

test('once a manager has chosen, the deal left over is no longer in question, and later matches by itself', () => {
  const left = deal('d2', { reviewAsked: true });
  assert.deepEqual(outline(planFunded([left], [account('a1', { linked: true })])), { ...NOTHING, settled: ['d2'] });
  assert.deepEqual(outline(planFunded([left], [account('a1', { linked: true }), account('a2')])).link, [['d2', 'a2']]);
});
