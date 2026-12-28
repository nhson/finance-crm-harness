// The ETL's Financial FinancialAccount upsert (spec 5.4 PUT /v1/financial-accounts/{accountNo}): what
// changed, which decides between "updated" and "unchanged" and whether lastSyncedAt moves.
import { describe, expect, it } from 'vitest';
import { financialAccountChanges } from '../../src/domain/financial-account-sync.js';

const stored = {
  holderId: 'person-1',
  productType: 'LOAN',
  productName: 'Vay tiêu dùng',
  status: 'ACTIVE',
  limitOrPrincipal: 50_000_000,
  outstandingBalance: 32_500_000,
  nextDueDate: '2026-12-15',
  daysPastDue: 0,
  lastPaymentDate: '2026-11-15',
  lastPaymentAmount: 2_100_000,
  openedDate: '2025-06-01',
} as const;

describe('financialAccountChanges', () => {
  it('is empty when the extract sends what is stored', () => {
    expect(financialAccountChanges(stored, { ...stored })).toEqual({});
  });

  it('holds every sent value that differs', () => {
    expect(
      financialAccountChanges(stored, { ...stored, outstandingBalance: 30_400_000, daysPastDue: 12, lastPaymentDate: '2026-12-01' }),
    ).toEqual({ outstandingBalance: 30_400_000, daysPastDue: 12, lastPaymentDate: '2026-12-01' });
  });

  it('counts a zero as a value: a paid-off balance is a change', () => {
    expect(financialAccountChanges(stored, { outstandingBalance: 0 })).toEqual({ outstandingBalance: 0 });
  });

  it('leaves values the extract did not send alone', () => {
    expect(financialAccountChanges(stored, { status: 'ACTIVE' })).toEqual({});
  });

  it('moves the account to another holder', () => {
    expect(financialAccountChanges(stored, { holderId: 'person-2' })).toEqual({ holderId: 'person-2' });
  });

  it('fills values a stored account lacks', () => {
    const bare = { ...stored, nextDueDate: null, lastPaymentAmount: null };

    expect(financialAccountChanges(bare, { nextDueDate: '2027-01-15', lastPaymentAmount: 1_000_000 })).toEqual({
      nextDueDate: '2027-01-15',
      lastPaymentAmount: 1_000_000,
    });
  });
});
