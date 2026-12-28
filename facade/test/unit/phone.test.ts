// Phone normalisation (spec 5.2): any common Vietnamese format in, E.164 (+84…) out.
import { describe, expect, it } from 'vitest';
import { normalisePhone } from '../../src/domain/phone.js';

describe('normalisePhone', () => {
  it.each([
    ['0912345678', '+84912345678'],
    ['+84912345678', '+84912345678'],
    ['84912345678', '+84912345678'],
    ['0912 345 678', '+84912345678'],
    ['0912.345.678', '+84912345678'],
    ['+84 91-234-5678', '+84912345678'],
    ['(+84) 912 345 678', '+84912345678'],
    ['0387654321', '+84387654321'],
    ['0567654321', '+84567654321'],
    ['0707654321', '+84707654321'],
    ['0812345678', '+84812345678'],
  ])('accepts the mobile number %s as %s', (input, expected) => {
    expect(normalisePhone(input)).toBe(expected);
  });

  it.each([
    ['024 3826 5555', '+842438265555'],
    ['028.3829.1234', '+842838291234'],
    ['+84 236 3821 000', '+842363821000'],
  ])('accepts the landline %s as %s', (input, expected) => {
    expect(normalisePhone(input)).toBe(expected);
  });

  it.each([
    ['empty', ''],
    ['too short', '091234567'],
    ['too long', '09123456789'],
    ['not a Vietnamese prefix', '0112345678'],
    ['landline too short', '0243826555'],
    ['letters', '09123abc78'],
    ['another country', '+14155552671'],
    ['a leading zero after +84', '+840912345678'],
  ])('rejects %s', (_case, input) => {
    expect(normalisePhone(input)).toBeUndefined();
  });
});
