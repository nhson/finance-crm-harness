// Person matching (spec 5.3, ADR 0005) and the fill-empty merge, as pure decisions.
import { describe, expect, it } from 'vitest';
import { decideMatch, fillEmpty } from '../../src/domain/matching.js';

// People found by phone, none holding a national ID.
const people = (...ids: string[]) => ids.map((id) => ({ id, nationalId: null }));

describe('decideMatch', () => {
  it('gives new when neither the phone nor the national ID matches anyone', () => {
    expect(decideMatch({ byPhone: [], byNationalId: [] })).toEqual({ kind: 'new' });
  });

  it('gives existing when only the phone matches, once', () => {
    expect(decideMatch({ byPhone: people('p1'), byNationalId: [] })).toEqual({ kind: 'existing', personId: 'p1' });
  });

  it('gives existing when only the national ID matches', () => {
    expect(decideMatch({ byPhone: [], byNationalId: ['p1'] })).toEqual({ kind: 'existing', personId: 'p1' });
  });

  it('gives existing when the phone and the national ID point to the same Person', () => {
    expect(decideMatch({ byPhone: people('p1'), byNationalId: ['p1'] })).toEqual({ kind: 'existing', personId: 'p1' });
  });

  it('gives ambiguous when the phone matches a Person holding a different national ID', () => {
    expect(
      decideMatch({ byPhone: [{ id: 'p1', nationalId: '001099012345' }], byNationalId: [], nationalId: '079188004321' }),
    ).toEqual({ kind: 'ambiguous', reviewNote: 'Số điện thoại trùng với khách hàng có số căn cước công dân khác', nationalIdTaken: false });
  });

  it('gives existing when the phone matches a Person holding the same national ID', () => {
    expect(
      decideMatch({ byPhone: [{ id: 'p1', nationalId: '001099012345' }], byNationalId: ['p1'], nationalId: '001099012345' }),
    ).toEqual({ kind: 'existing', personId: 'p1' });
  });

  it('gives ambiguous when the phone matches several People', () => {
    expect(decideMatch({ byPhone: people('p1', 'p2'), byNationalId: [] })).toEqual({
      kind: 'ambiguous',
      reviewNote: 'Số điện thoại trùng với 2 khách hàng',
      nationalIdTaken: false,
    });
  });

  it('gives ambiguous when the phone and the national ID point to different People', () => {
    expect(decideMatch({ byPhone: people('p1'), byNationalId: ['p2'] })).toEqual({
      kind: 'ambiguous',
      reviewNote: 'Số điện thoại và số căn cước công dân thuộc về hai khách hàng khác nhau',
      nationalIdTaken: true,
    });
  });

  it('names both conflicts when the phone matches several People and the ID another', () => {
    expect(decideMatch({ byPhone: people('p1', 'p2'), byNationalId: ['p3'] })).toEqual({
      kind: 'ambiguous',
      reviewNote: 'Số điện thoại trùng với 2 khách hàng; số căn cước công dân trùng với khách hàng khác',
      nationalIdTaken: true,
    });
  });

  it('keeps one review note shape when the ID matches one of several phone hits', () => {
    expect(decideMatch({ byPhone: people('p1', 'p2'), byNationalId: ['p2'] })).toEqual({
      kind: 'ambiguous',
      reviewNote: 'Số điện thoại trùng với 2 khách hàng',
      nationalIdTaken: true,
    });
  });
});

describe('fillEmpty', () => {
  it('fills the empty nationalId, email and dateOfBirth from the request', () => {
    expect(
      fillEmpty(
        { nationalId: '', email: '', dateOfBirth: null },
        { nationalId: '001099012345', email: 'an@example.com', dateOfBirth: '1990-01-02' },
      ),
    ).toEqual({ nationalId: '001099012345', email: 'an@example.com', dateOfBirth: '1990-01-02' });
  });

  it('never overwrites a value the Person already has', () => {
    expect(
      fillEmpty(
        { nationalId: '001099012345', email: 'old@example.com', dateOfBirth: '1980-05-06' },
        { nationalId: '079188004321', email: 'new@example.com', dateOfBirth: '1990-01-02' },
      ),
    ).toEqual({});
  });

  it('changes nothing for fields the request leaves out', () => {
    expect(fillEmpty({ nationalId: '', email: '', dateOfBirth: null }, { email: 'an@example.com' })).toEqual({
      email: 'an@example.com',
    });
  });
});
