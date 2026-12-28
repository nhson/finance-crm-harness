// PUT /v1/financial-accounts/{accountNo} (spec 5.4): the ETL loads one Financial Account. The extract is
// the truth for its values; lastSyncedAt moves only when one of them changed (SA-03, CM-08).
import { financialAccountChanges, type FinancialAccountFields } from '../domain/financial-account-sync.js';
import type { FinancialAccount } from '../domain/financial-account.js';
import { ApiError } from '../errors.js';
import { type TwentyClient, TwentyDuplicate } from '../twenty/client.js';

export type FinancialAccountResult = {
  status: 200 | 201;
  body: { financialAccountId: string; result: 'created' | 'updated' | 'unchanged' };
};

export async function upsertFinancialAccount(twenty: TwentyClient, accountNo: string, financialAccount: FinancialAccount): Promise<FinancialAccountResult> {
  const { holderExternalId, ...values } = financialAccount;
  const holder = await twenty.findPersonByExternalId(holderExternalId);
  if (!holder) {
    throw new ApiError('PERSON_NOT_RESOLVED', 'No Person has this holderExternalId; send the Person first', 'holderExternalId');
  }
  const sent: Partial<FinancialAccountFields> = { ...values, holderId: holder.id };

  try {
    return await upsertOnce(twenty, accountNo, sent);
  } catch (error) {
    // A concurrent request created this account between our lookup and write: it now exists.
    if (!(error instanceof TwentyDuplicate)) throw error;
    return upsertOnce(twenty, accountNo, sent);
  }
}

async function upsertOnce(twenty: TwentyClient, accountNo: string, sent: Partial<FinancialAccountFields>): Promise<FinancialAccountResult> {
  const stored = await twenty.findFinancialAccountByNo(accountNo);
  if (!stored) {
    const financialAccountId = await twenty.createFinancialAccount(accountNo, sent, new Date());
    return { status: 201, body: { financialAccountId, result: 'created' } };
  }
  const { id, ...storedValues } = stored;
  const changes = financialAccountChanges(storedValues, sent);
  if (Object.keys(changes).length === 0) return { status: 200, body: { financialAccountId: id, result: 'unchanged' } };
  await twenty.updateFinancialAccount(id, changes, new Date());
  return { status: 200, body: { financialAccountId: id, result: 'updated' } };
}
