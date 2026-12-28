import { describe, expect, it } from 'vitest';
import { waitForRoom } from '../e2e/schedule.js';

const mark = Date.parse('2026-12-27T05:45:00Z');
const at = (seconds: number) => mark + seconds * 1000;

describe('waiting for room between two scheduled scans', () => {
  it('waits out the minute a scan may start in, even a late one', () => {
    expect(waitForRoom(at(0), 30_000)).toBe(70_000);
    expect(waitForRoom(at(53), 30_000)).toBe(17_000);
  });
  it('does not wait when the test fits before the next scan', () => {
    expect(waitForRoom(at(70), 100_000)).toBe(0);
    expect(waitForRoom(at(270), 30_000)).toBe(0);
  });
  it('goes past the next scan when the test does not fit', () => {
    expect(waitForRoom(at(271), 30_000)).toBe(29_000 + 70_000);
  });
  it('refuses a test longer than the free time', () => {
    expect(() => waitForRoom(at(0), 231_000)).toThrow();
  });
});
