// Routing decisions (Phase 1a spec 5.1, 5.2, 5.7; acceptance B1): which rule a record matches, and
// which Team member gets it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchRule, pickMember, type Membership, type Rule } from '../src/logic/routing.ts';

const rule = (over: Partial<Rule>): Rule => ({ id: 'r', priority: 1, active: true, teamId: 't', conditions: {}, ...over });

test('the first active rule by priority whose conditions all match', () => {
  const rules = [
    rule({ id: 'cards', priority: 2, conditions: { productType: 'CARD' } }),
    rule({ id: 'loans-hcm', priority: 1, conditions: { productType: 'LOAN', province: 'HO_CHI_MINH' } }),
    rule({ id: 'loans', priority: 3, conditions: { productType: 'LOAN' } }),
  ];
  assert.equal(matchRule(rules, { productType: 'LOAN', province: 'HO_CHI_MINH' })?.id, 'loans-hcm');
  assert.equal(matchRule(rules, { productType: 'LOAN', province: 'HA_NOI' })?.id, 'loans');
  assert.equal(matchRule(rules, { productType: 'CARD', province: null })?.id, 'cards');
});

test('an empty condition matches anything, including a record with no value', () => {
  const rules = [rule({ id: 'any', conditions: { productType: null, source: undefined } })];
  assert.equal(matchRule(rules, { productType: null, source: 'HOTLINE' })?.id, 'any');
});

test('a condition set on the rule does not match a record without that value', () => {
  assert.equal(matchRule([rule({ conditions: { source: 'HOTLINE' } })], { source: null }), undefined);
});

test('inactive rules are skipped; no match gives undefined', () => {
  assert.equal(matchRule([rule({ active: false })], {}), undefined);
  assert.equal(matchRule([], {}), undefined);
});

test('equal priorities are settled by id, so the choice never depends on read order', () => {
  const a = rule({ id: 'a', priority: 1 });
  const b = rule({ id: 'b', priority: 1 });
  assert.equal(matchRule([b, a], {})?.id, 'a');
});

const member = (memberId: string, over: Partial<Membership> = {}): Membership => ({
  id: `m-${memberId}`,
  memberId,
  limit: 30,
  available: true,
  lastAssignedAt: null,
  createdAt: '2027-01-01T00:00:00Z',
  ...over,
});

test('picks whoever has waited longest: never assigned first, then the oldest last assignment', () => {
  const team = [
    member('a', { lastAssignedAt: '2027-01-04T09:00:00Z' }),
    member('b', { lastAssignedAt: '2027-01-04T08:00:00Z' }),
    member('c', { lastAssignedAt: null, createdAt: '2027-01-02T00:00:00Z' }),
  ];
  assert.equal(pickMember(team, new Map())?.memberId, 'c');
  assert.equal(pickMember(team.slice(0, 2), new Map())?.memberId, 'b');
});

test('skips a member at their limit and an unavailable member', () => {
  const team = [member('full', { limit: 2 }), member('away', { available: false }), member('free', { lastAssignedAt: '2027-01-04T09:00:00Z' })];
  assert.equal(pickMember(team, new Map([['full', 2]]))?.memberId, 'free');
});

test('a member under their limit can still take one', () => {
  assert.equal(pickMember([member('a', { limit: 2 })], new Map([['a', 1]]))?.memberId, 'a');
});

test('skips the member named in except (the current owner, at reassignment)', () => {
  const team = [member('owner'), member('other', { lastAssignedAt: '2027-01-04T09:00:00Z' })];
  assert.equal(pickMember(team, new Map(), 'owner')?.memberId, 'other');
});

test('nobody free gives undefined', () => {
  assert.equal(pickMember([member('away', { available: false })], new Map()), undefined);
  assert.equal(pickMember([], new Map()), undefined);
});

test('a membership with no member is skipped', () => {
  assert.equal(pickMember([member('', { memberId: null })], new Map()), undefined);
});

test('ten records in a row go round the Team in turn (B1)', () => {
  const team = [member('a'), member('b', { createdAt: '2027-01-01T00:00:01Z' }), member('c', { createdAt: '2027-01-01T00:00:02Z' })];
  const picks: string[] = [];
  for (let i = 0; i < 10; i++) {
    const picked = pickMember(team, new Map())!;
    picks.push(picked.memberId!);
    picked.lastAssignedAt = new Date(Date.UTC(2027, 0, 4, 9, i)).toISOString();
  }
  assert.deepEqual(picks, ['a', 'b', 'c', 'a', 'b', 'c', 'a', 'b', 'c', 'a']);
});
