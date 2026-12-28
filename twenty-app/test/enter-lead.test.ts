// Entering a Lead by hand and referring a customer (Phase 1b spec 5.2, 5.4).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isRequestId, mayEnterLead, ownerFor, refusalText, requestKey } from '../src/logic/enter-lead.ts';

test("an officer's Lead is theirs, even if the request names someone else", () => {
  assert.equal(ownerFor({ id: 'me', role: 'Sales' }), 'me');
  assert.equal(ownerFor({ id: 'me', role: 'Sales' }, 'someone-else'), 'me');
});

test("a manager's Lead goes to whom they picked, or is routed", () => {
  assert.equal(ownerFor({ id: 'me', role: 'Manager' }, 'officer'), 'officer');
  assert.equal(ownerFor({ id: 'me', role: 'Manager' }, ''), undefined);
  assert.equal(ownerFor({ id: 'me', role: 'Admin' }), undefined);
});

test('service staff refer a customer; they do not enter Leads', () => {
  assert.deepEqual((['Admin', 'Manager', 'Sales', 'Service'] as const).filter(mayEnterLead), ['Admin', 'Manager', 'Sales']);
});

test("a form's key fits the facade's limit and differs per member", () => {
  const id = '0123456789abcdef0123456789abcdef';
  assert.ok(isRequestId(id));
  for (const bad of [undefined, '', 'short', 'x'.repeat(32), `${id}0000000`]) assert.equal(isRequestId(bad), false, String(bad));
  const member = '28c6312e-19f7-4cfe-932e-530212596ff8';
  assert.ok(requestKey(member, id).length <= 100);
  assert.notEqual(requestKey(member, id), requestKey('another', id));
});

test('a refusal says what to correct, and that saving again is safe', () => {
  assert.match(refusalText('VALIDATION_FAILED', 'phone'), /Số điện thoại/);
  assert.match(refusalText('VALIDATION_FAILED', 'fullName'), /họ tên/);
  assert.match(refusalText('UPSTREAM_UNAVAILABLE', undefined), /không bị tạo hai lần/);
});
