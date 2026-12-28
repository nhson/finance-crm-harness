import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLACEHOLDER_SETTINGS } from '../lib/placeholder-settings.mjs';
import { LIMITS, STAFF } from './staff.mjs';

const count = (filter) => STAFF.filter(filter).length;

test('the staff of spec 7: 4 sales officers (2 per sales Team), 3 service agents, 2 for each back-office Team, 2 Team leads', () => {
  assert.equal(count((p) => p.role === 'Sales' && p.team === 'Loans'), 2);
  assert.equal(count((p) => p.role === 'Sales' && p.team === 'Cards'), 2);
  assert.equal(count((p) => p.role === 'Service' && p.team === 'Service'), 3);
  for (const team of ['Back office', 'Card operations']) assert.equal(count((p) => p.role === 'Service' && p.team === team), 2);
  assert.equal(count((p) => p.role === 'Manager' && p.leads), 2);
  assert.ok(STAFF.every((p) => p.email.endsWith('@crm.test')));
});

test('every Team the staff join or lead is a placeholder Team, and every Team has a lead', () => {
  const teams = PLACEHOLDER_SETTINGS.find((s) => s.object === 'team').records.map((t) => t.name);
  for (const p of STAFF) for (const t of [p.team, ...(p.leads ?? [])].filter(Boolean)) assert.ok(teams.includes(t), t);
  assert.deepEqual(STAFF.flatMap((p) => p.leads ?? []).sort(), [...teams].sort());
});

test('limits are 30 for sales and 20 for service (spec 4.1)', () => {
  assert.deepEqual(LIMITS, { Sales: 30, Service: 20 });
});
