// POST /v1/financial-accounts:batch (spec 5.4): each record is checked and upserted on its own,
// so one bad record never stops the others (SA-02). A record the caller got wrong becomes a reject;
// a failure of Twenty itself fails the whole call, which is safe to resend (every write is an
// idempotent upsert).
import { repeatedKeys } from '../domain/batch.js';
import { type FinancialAccountBatchEnvelope, FinancialAccountBatchRecord } from '../domain/financial-account.js';
import { validateObject } from '../domain/validate.js';
import { ApiError } from '../errors.js';
import type { TwentyClient } from '../twenty/client.js';
import { upsertFinancialAccount } from './upsert-financial-account.js';

export type BatchReject = { index: number; accountNo?: string; code: string; message: string };
export type BatchResult = {
  batchId: string;
  received: number;
  created: number;
  updated: number;
  unchanged: number;
  rejected: number;
  rejects: BatchReject[];
};

// Records in flight at once: enough to overlap Twenty's round trips, few enough not to crowd it.
const CONCURRENCY = 8;

export async function loadFinancialAccountBatch(twenty: TwentyClient, batch: FinancialAccountBatchEnvelope): Promise<BatchResult> {
  const { batchId, records } = batch;
  const accountNoOf = (r: unknown) => {
    const value = (r as { accountNo?: unknown } | null)?.accountNo;
    return typeof value === 'string' ? value : undefined;
  };
  const repeated = repeatedKeys(records.map(accountNoOf));
  const counts = { created: 0, updated: 0, unchanged: 0 };
  const rejects: BatchReject[] = [];

  const loadOne = async (raw: unknown, index: number) => {
    const accountNo = accountNoOf(raw);
    const reject = (error: ApiError) =>
      rejects.push({ index, ...(accountNo ? { accountNo } : {}), code: error.code, message: error.message });

    if (repeated.has(index)) {
      return reject(new ApiError('VALIDATION_FAILED', 'accountNo appears earlier in this batch', 'accountNo'));
    }
    const checked = validateObject(FinancialAccountBatchRecord, raw);
    if ('error' in checked) return reject(checked.error);
    const { accountNo: key, ...financialAccount } = checked.data;
    try {
      const { body } = await upsertFinancialAccount(twenty, key, financialAccount);
      counts[body.result] += 1;
    } catch (error) {
      // The caller's mistake (unknown holder, ...) is this record's reject; anything else fails the call.
      if (error instanceof ApiError && error.status < 500) return reject(error);
      throw error;
    }
  };

  // Once one record fails the call, the other workers stop taking records, so nothing is written
  // after the caller has been told the call failed.
  let next = 0;
  let failed = false;
  const worker = async () => {
    while (!failed && next < records.length) {
      const index = next++;
      try {
        await loadOne(records[index], index);
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  const outcomes = await Promise.allSettled(Array.from({ length: Math.min(CONCURRENCY, records.length) }, worker));
  const failure = outcomes.find((o) => o.status === 'rejected');
  if (failure) throw failure.reason;

  rejects.sort((a, b) => a.index - b.index);
  return { batchId, received: records.length, ...counts, rejected: rejects.length, rejects };
}
