// The Vietnamese wording (CM-07, ADR 0015): nothing left untranslated, and one wording per stage.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { STAGES } from '../../scripts/lib/standard-settings.mjs';
import { STAGE_LABELS } from '../src/logic/labels.ts';

/** [where it shows, source, translation]. The strings of the Move stage form have no group in the file. */
const entries = (locale: string): [string, string, string][] =>
  Object.entries(JSON.parse(readFileSync(new URL(`../locales/${locale}.json`, import.meta.url), 'utf8')) as Record<string, string | Record<string, string>>).flatMap(
    ([key, value]) =>
      typeof value === 'string'
        ? [['form', key, value] as [string, string, string]]
        : Object.entries(value).map(([source, text]) => [key, source, text] as [string, string, string]),
  );
const ids = (locale: string) => entries(locale).map(([where, source]) => `${where}: ${source}`).sort();

test('every string of the App has a Vietnamese translation', () => {
  assert.deepEqual(ids('vi-VN'), ids('en'));
  assert.deepEqual(entries('vi-VN').filter(([, , vi]) => !vi), []);
});

test('a translation keeps the placeholders of its source', () => {
  const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const [, source, vi] of entries('vi-VN')) assert.deepEqual(holes(vi), holes(source), source);
});

test('the stage options and the stages the App writes in texts are worded the same', () => {
  assert.deepEqual(Object.fromEntries(STAGES.map(([value, label]) => [value, label])), STAGE_LABELS);
});
