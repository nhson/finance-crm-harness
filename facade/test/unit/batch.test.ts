import { describe, expect, it } from 'vitest';
import { repeatedKeys } from '../../src/domain/batch.js';

describe('repeatedKeys', () => {
  it('is empty when every key is different', () => {
    expect(repeatedKeys(['A', 'B', 'C'])).toEqual(new Set());
  });

  it('marks every later occurrence, never the first', () => {
    expect(repeatedKeys(['A', 'B', 'A', 'C', 'A', 'B'])).toEqual(new Set([2, 4, 5]));
  });

  it('ignores records without a key (they are rejected for that)', () => {
    expect(repeatedKeys([undefined, 'A', undefined])).toEqual(new Set());
  });
});
