import assert from 'node:assert/strict';
import { test } from 'node:test';
import { missingRecords, withTeamIds } from './settings.mjs';
import { CASE_TYPES, LEAD_SOURCES, PLACEHOLDER_SETTINGS } from './placeholder-settings.mjs';

const records = (object) => PLACEHOLDER_SETTINGS.find((s) => s.object === object).records;

test('every Lead source and Case type has exactly one Deadline policy', () => {
  const policies = records('deadlinePolicy');
  assert.deepEqual(policies.filter((p) => p.appliesTo === 'LEAD_SOURCE').map((p) => p.source).sort(), [...LEAD_SOURCES].sort());
  assert.deepEqual(policies.filter((p) => p.appliesTo === 'CASE_TYPE').map((p) => p.caseType).sort(), [...CASE_TYPES].sort());
  assert.ok(policies.every((p) => p.workingHours > 0));
  assert.ok(policies.filter((p) => p.appliesTo === 'CASE_TYPE').every((p) => p.warnAtPercent === 80));
});

test('every rule names a Team created before it', () => {
  const teams = new Set(records('team').map((t) => t.name));
  const order = PLACEHOLDER_SETTINGS.map((s) => s.object);
  for (const object of ['routingRule', 'caseRouting']) {
    assert.ok(order.indexOf('team') < order.indexOf(object));
    for (const rule of records(object)) assert.ok(teams.has(rule.team), `${object} ${rule.name}: no Team ${rule.team}`);
  }
});

test('the working week is Monday to Friday, 08:00 to 17:30', () => {
  const [calendar] = records('workingCalendar');
  assert.equal(calendar.mondayStart, '08:00');
  assert.equal(calendar.fridayEnd, '17:30');
  assert.equal(calendar.saturdayStart, null);
  assert.equal(calendar.sundayEnd, null);
});

test('Holidays are 2027 weekdays', () => {
  for (const { date } of records('holiday')) {
    assert.match(date, /^2027-/);
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    assert.ok(day !== 0 && day !== 6, `${date} is a weekend`);
  }
});

test('the checklists follow spec 4.1', () => {
  const docs = (type) => records('checklistTemplate').filter((t) => t.productType === type).map((t) => t.document);
  assert.deepEqual(docs('LOAN'), ['Căn cước công dân', 'Chứng minh thu nhập', 'Chứng minh địa chỉ', 'Đơn đăng ký đã ký']);
  assert.deepEqual(docs('CARD'), ['Căn cước công dân', 'Chứng minh thu nhập', 'Đơn đăng ký đã ký']);
});

test('a workspace that has Teams already gets only the Teams of a kind it lacks', () => {
  const before = [{ name: 'Vay tiêu dùng', kind: 'SALES' }, { name: 'Service', kind: 'SERVICE' }];
  assert.deepEqual(missingRecords('team', records('team'), before).map((t) => t.name), ['Back office', 'Card operations']);
  assert.deepEqual(missingRecords('team', records('team'), records('team')), []);
  assert.deepEqual(missingRecords('salesSetting', records('salesSetting'), [{ name: 'Sales' }]), []);
});

test('the Service setting points at the two Teams that take Work orders', () => {
  const teamIds = new Map([['Back office', 'b'], ['Card operations', 'c']]);
  assert.deepEqual(withTeamIds('serviceSetting', records('serviceSetting')[0], teamIds), { name: 'Service', backOfficeTeamId: 'b', cardOperationsTeamId: 'c', workOrderHours: 8, urgentHours: 1 });
  assert.throws(() => withTeamIds('serviceSetting', records('serviceSetting')[0], new Map()), /does not exist/);
});
