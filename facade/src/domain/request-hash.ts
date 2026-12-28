// A stable fingerprint of a normalised request body, stored on what the request created, so a
// reused Idempotency-Key can be told apart from a replay (spec 5.4). Hash it after validation, so
// phone formats and spacing that normalise alike hash alike.
import { createHash } from 'node:crypto';
import { ApiError } from '../errors.js';

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, v]) => [k, canonical(v)]),
    );
  }
  return value;
}

export function requestHash(body: Record<string, unknown>): string {
  return createHash('sha256').update(JSON.stringify(canonical(body))).digest('hex');
}

/** A request reusing an Idempotency-Key must be the same request: otherwise 409 (spec 5.4). */
export function assertSameRequest(storedHash: string | null, hash: string): void {
  if (storedHash !== hash) {
    throw new ApiError('IDEMPOTENCY_CONFLICT', 'This Idempotency-Key was already used with a different body');
  }
}
