import { describe, expect, it } from 'vitest';
import { parseCallers } from '../../src/callers.js';

const KEY = 'k'.repeat(32);

describe('FACADE_API_KEYS', () => {
  it('names each caller by its key', () => {
    expect(parseCallers(`webform:${KEY}, etl:${KEY}2`)).toEqual({ callers: { webform: KEY, etl: `${KEY}2` }, withoutKey: [] });
  });

  it('switches off a caller whose key is empty, and keeps the others', () => {
    expect(parseCallers(`webform:${KEY},crm:`)).toEqual({ callers: { webform: KEY }, withoutKey: ['crm'] });
  });

  it.each([
    [undefined, /not set/],
    [' ', /not set/],
    ['crm:', /no caller with a key/],
    ['webform', /must look like/],
    [`:${KEY}`, /must look like/],
    [`webform:${KEY}:x`, /must look like/],
    ['webform:short', /shorter than 16/],
    [`webform:${KEY},webform:${KEY}`, /listed twice/],
    [`crm:,crm:${KEY}`, /listed twice/],
  ])('refuses %s', (raw, message) => {
    expect(() => parseCallers(raw)).toThrow(message);
  });
});
