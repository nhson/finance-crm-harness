// POST /v1/financial-accounts:batch: the ETL loads up to 500 accounts per call (issue #9).
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { call, twentyRecord } from './facade.js';

const uniquePhone = () => `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
const uniqueCif = () => `CIF-${randomUUID().slice(0, 8)}`;
const uniqueAccountNo = () => `LN-${randomUUID().slice(0, 12)}`;

async function customer(): Promise<{ cif: string; personId: string }> {
  const cif = uniqueCif();
  const res = await call('etl', 'PUT', `/v1/people/${cif}`, { body: { fullName: 'Võ Thị Lan', phone: uniquePhone() } });
  expect(res.status).toBe(201);
  return { cif, personId: res.body.personId };
}

const record = (holderExternalId: string, overrides: Record<string, unknown> = {}) => ({
  accountNo: uniqueAccountNo(),
  holderExternalId,
  productType: 'CARD',
  productName: 'Thẻ tín dụng Classic',
  status: 'ACTIVE',
  limitOrPrincipal: 30_000_000,
  outstandingBalance: 4_200_000,
  nextDueDate: '2026-12-20',
  daysPastDue: 0,
  openedDate: '2024-03-10',
  ...overrides,
});

const postBatch = (body: unknown) => call('etl', 'POST', '/v1/financial-accounts:batch', { body });

describe('POST /v1/financial-accounts:batch', () => {
  it('loads every record and counts them', async () => {
    const holder = await customer();
    const records = [record(holder.cif), record(holder.cif), record(holder.cif)];

    const res = await postBatch({ batchId: '20261203-accounts-001', records });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      batchId: '20261203-accounts-001',
      received: 3,
      created: 3,
      updated: 0,
      unchanged: 0,
      rejected: 0,
      rejects: [],
    });
  });

  it('loads the good records and rejects exactly the bad ones, with index and reason', async () => {
    const holder = await customer();
    const good = [record(holder.cif), record(holder.cif)];
    const unknownHolder = record(uniqueCif());
    const negative = record(holder.cif, { outstandingBalance: -5 });
    const badDate = record(holder.cif, { nextDueDate: '2026-13-01' });
    const records = [good[0], unknownHolder, negative, good[1], badDate];

    const res = await postBatch({ batchId: 'mixed', records });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ received: 5, created: 2, rejected: 3 });
    expect(res.body.rejects).toEqual([
      { index: 1, accountNo: unknownHolder.accountNo, code: 'PERSON_NOT_RESOLVED', message: expect.any(String) },
      { index: 2, accountNo: negative.accountNo, code: 'VALIDATION_FAILED', message: 'outstandingBalance is not valid' },
      { index: 4, accountNo: badDate.accountNo, code: 'VALIDATION_FAILED', message: 'nextDueDate is not a real date' },
    ]);
    const loaded = await call('etl', 'PUT', `/v1/financial-accounts/${good[1]!.accountNo}`, { body: { holderExternalId: holder.cif } });
    expect(loaded.body.result).toBe('unchanged');
  });

  it('reports a resent batch as unchanged and leaves lastSyncedAt alone', async () => {
    const holder = await customer();
    const body = { batchId: 'again', records: [record(holder.cif), record(holder.cif)] };
    const first = await postBatch(body);
    expect(first.body.created).toBe(2);
    const one = await call('etl', 'PUT', `/v1/financial-accounts/${body.records[0]!.accountNo}`, { body: { holderExternalId: holder.cif } });
    const before = await twentyRecord('financialAccounts', one.body.financialAccountId);

    const again = await postBatch(body);

    expect(again.body).toMatchObject({ received: 2, created: 0, updated: 0, unchanged: 2, rejected: 0 });
    expect((await twentyRecord('financialAccounts', one.body.financialAccountId)).lastSyncedAt).toBe(before.lastSyncedAt);
  });

  it('counts changed records as updated', async () => {
    const holder = await customer();
    const first = record(holder.cif);
    await postBatch({ batchId: 'day-1', records: [first] });

    const res = await postBatch({ batchId: 'day-2', records: [{ ...first, outstandingBalance: 0, status: 'CLOSED' }] });

    expect(res.body).toMatchObject({ received: 1, updated: 1, rejected: 0 });
  });

  it('rejects a record whose accountNo appears earlier in the batch', async () => {
    const holder = await customer();
    const first = record(holder.cif);

    const res = await postBatch({ batchId: 'dup', records: [first, { ...first, outstandingBalance: 1 }] });

    expect(res.body).toMatchObject({ received: 2, created: 1, rejected: 1 });
    expect(res.body.rejects).toEqual([
      { index: 1, accountNo: first.accountNo, code: 'VALIDATION_FAILED', message: 'accountNo appears earlier in this batch' },
    ]);
  });

  it('writes none of a 501-record batch, even its good records', async () => {
    const holder = await customer();
    const records = Array.from({ length: 501 }, () => record(holder.cif));

    const res = await postBatch({ batchId: 'too-big', records });

    expect(res.status).toBe(422);
    const first = await call('etl', 'PUT', `/v1/financial-accounts/${records[0]!.accountNo}`, { body: { holderExternalId: holder.cif } });
    expect(first.body.result).toBe('created');
  });

  it.each([
    ['no records', { batchId: 'x' }],
    ['no batchId', { records: [] }],
    ['records not a list', { batchId: 'x', records: {} }],
    ['an unknown envelope field', { batchId: 'x', records: [], extra: 1 }],
    ['more than 500 records', { batchId: 'x', records: Array.from({ length: 501 }, () => record('CIF-none')) }],
  ])('refuses %s with 422 and writes nothing', async (_case, body) => {
    const res = await postBatch(body);

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('loads 500 records within 30 seconds, whether new, unchanged or updated (F0-30)', { timeout: 300_000 }, async () => {
    const holders = await Promise.all(Array.from({ length: 25 }, () => customer()));
    const records = Array.from({ length: 500 }, (_, i) => record(holders[i % holders.length]!.cif));
    const timed = async (label: string, body: unknown) => {
      const startedAt = performance.now();
      const res = await postBatch(body);
      const seconds = (performance.now() - startedAt) / 1000;
      console.log(`F0-30: 500 ${label} records took ${seconds.toFixed(1)} s`);
      expect(seconds).toBeLessThan(30);
      return res.body;
    };

    expect(await timed('new', { batchId: 'throughput-1', records })).toMatchObject({ created: 500, rejected: 0 });
    expect(await timed('unchanged', { batchId: 'throughput-2', records })).toMatchObject({ unchanged: 500, rejected: 0 });
    const changed = records.map((r) => ({ ...r, outstandingBalance: r.outstandingBalance - 100_000, daysPastDue: 1 }));
    expect(await timed('updated', { batchId: 'throughput-3', records: changed })).toMatchObject({ updated: 500, rejected: 0 });
  });
});
