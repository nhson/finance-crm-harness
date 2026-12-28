import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crmKeyFrom } from './facade-key.mjs';

const composeEnv = { FACADE_API_KEYS: 'webform:aaa,etl:bbb,crm:ccc' };

test('locally the key comes from compose/.env', () => {
  assert.equal(crmKeyFrom({ workspace: {}, composeEnv, remote: false }), 'ccc');
  assert.equal(crmKeyFrom({ workspace: {}, composeEnv: { FACADE_API_KEYS: 'webform:aaa' }, remote: false }), undefined);
  assert.equal(crmKeyFrom({ workspace: {}, composeEnv: {}, remote: false }), undefined);
});

test('for the VPS it comes from the workspace file, never the local key', () => {
  assert.equal(crmKeyFrom({ workspace: { VPS_FACADE_CRM_KEY: 'vps' }, composeEnv, remote: true }), 'vps');
  assert.equal(crmKeyFrom({ workspace: {}, composeEnv, remote: true }), undefined);
});
