// The ETL's Financial FinancialAccount upsert (spec 5.4 PUT /v1/financial-accounts/{accountNo}).
import { changedValues } from './changes.js';

/** An account's values as the facade writes them; money in whole VND. */
export type FinancialAccountFields = {
  holderId: string;
  productType: string;
  productName: string;
  status: string;
  limitOrPrincipal: number;
  outstandingBalance: number;
  nextDueDate: string;
  daysPastDue: number;
  lastPaymentDate: string;
  lastPaymentAmount: number;
  openedDate: string;
};

/** The same values as stored, where a missing value is null. */
export type StoredFinancialAccountFields = { [K in keyof FinancialAccountFields]: FinancialAccountFields[K] | null };

const FIELDS = [
  'holderId', 'productType', 'productName', 'status', 'limitOrPrincipal', 'outstandingBalance',
  'nextDueDate', 'daysPastDue', 'lastPaymentDate', 'lastPaymentAmount', 'openedDate',
] as const satisfies readonly (keyof FinancialAccountFields)[];

/** What to write. Empty means "unchanged": nothing is written and lastSyncedAt stays. */
export function financialAccountChanges(
  stored: StoredFinancialAccountFields,
  sent: Partial<FinancialAccountFields>,
): Partial<FinancialAccountFields> {
  return changedValues<FinancialAccountFields>(FIELDS, stored, sent);
}
