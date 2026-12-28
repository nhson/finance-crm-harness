// The request hash that tells a replay from a reused Idempotency-Key (spec 5.4).
import { describe, expect, it } from 'vitest';
import { LeadRequest } from '../../src/domain/lead.js';
import { requestHash } from '../../src/domain/request-hash.js';

describe('requestHash', () => {
  it('is the same whatever the order of the keys', () => {
    expect(requestHash({ fullName: 'An', phone: '+84912345678', amount: 5 })).toBe(
      requestHash({ amount: 5, phone: '+84912345678', fullName: 'An' }),
    );
  });

  it('differs when a value differs', () => {
    expect(requestHash({ fullName: 'An', amount: 5 })).not.toBe(requestHash({ fullName: 'An', amount: 6 }));
  });

  it('ignores fields left out, so an absent field and an undefined one hash alike', () => {
    expect(requestHash({ fullName: 'An', note: undefined })).toBe(requestHash({ fullName: 'An' }));
  });

  it('is a SHA-256 hex digest, not the values themselves (pseudonymous, not anonymous)', () => {
    expect(requestHash({ phone: '+84912345678' })).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('requestHash of a Lead', () => {
  const lead = (body: Record<string, unknown>) =>
    LeadRequest.parse({ productType: 'LOAN', source: 'WEB_FORM', fullName: 'Nguyễn Văn An', ...body });

  it('is the same for any format of the same phone', () => {
    const hashes = ['0912 345 678', '+84912345678', '84912.345.678'].map((phone) => requestHash(lead({ phone })));

    expect(new Set(hashes).size).toBe(1);
  });

  it('differs for a different phone', () => {
    expect(requestHash(lead({ phone: '0912345678' }))).not.toBe(requestHash(lead({ phone: '0912345679' })));
  });
});
