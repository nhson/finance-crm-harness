// CSV exports a spreadsheet opens safely (Phase 1b spec 5.8).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toCsv } from '../src/logic/csv.ts';

test('a text that begins like a formula is made plain; numbers and other texts are left as they are', () => {
  assert.equal(toCsv([['=1+1', '+84', '-5', '@x', 'a=b', 'Nguyễn "An"', -5]]), '\ufeff"\'=1+1";"\'+84";"\'-5";"\'@x";"a=b";"Nguyễn ""An""";"-5"\r\n');
});
