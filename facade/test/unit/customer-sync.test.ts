// The ETL's Person upsert (spec 5.4 PUT /v1/people): what to overwrite, and when a match is
// really another customer.
import { describe, expect, it } from 'vitest';
import { changedFields, customerIdConflict } from '../../src/domain/customer-sync.js';

const stored = {
  fullName: 'Trần Thị Bình',
  phone: '+84987654321',
  nationalId: '079188004321',
  email: 'binh@example.com',
  dateOfBirth: '1988-04-12',
  province: 'HO_CHI_MINH',
};

describe('changedFields', () => {
  it('is empty when the source sends what is stored', () => {
    expect(changedFields(stored, { ...stored })).toEqual({});
  });

  it('overwrites every given field that differs: the source system is the truth', () => {
    expect(
      changedFields(stored, { ...stored, fullName: 'Trần Thị Bình An', email: 'binh.an@example.com', province: 'HA_NOI' }),
    ).toEqual({ fullName: 'Trần Thị Bình An', email: 'binh.an@example.com', province: 'HA_NOI' });
  });

  it('leaves fields the source did not send alone', () => {
    expect(changedFields(stored, { fullName: stored.fullName, phone: stored.phone })).toEqual({});
  });

  it('fills fields the Person lacks', () => {
    const lead = { fullName: 'Trần Thị Bình', phone: '+84987654321', nationalId: null, email: null, dateOfBirth: null, province: null };

    expect(changedFields(lead, { ...stored })).toEqual({
      nationalId: stored.nationalId,
      email: stored.email,
      dateOfBirth: stored.dateOfBirth,
      province: stored.province,
    });
  });
});

describe('customerIdConflict', () => {
  it('is none when the matched Person has no customer ID yet (a Person from a Lead)', () => {
    expect(customerIdConflict({ externalId: null }, 'CIF-1')).toBeUndefined();
  });

  it('is none when the matched Person already has this customer ID', () => {
    expect(customerIdConflict({ externalId: 'CIF-1' }, 'CIF-1')).toBeUndefined();
  });

  it('flags a matched Person who is already another customer', () => {
    expect(customerIdConflict({ externalId: 'CIF-2' }, 'CIF-1')).toBe('Matches a person with a different customer ID');
  });
});
