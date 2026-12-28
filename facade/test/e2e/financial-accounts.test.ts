// PUT /v1/financial-accounts/{accountNo}: the ETL loads a Customer's loans and cards (issue #8).
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { call, twentyRecord } from './facade.js';

const uniquePhone = () => `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
const uniqueCif = () => `CIF-${randomUUID().slice(0, 8)}`;
const uniqueAccountNo = () => `LN-${randomUUID().slice(0, 12)}`;

async function customer(): Promise<{ cif: string; personId: string }> {
  const cif = uniqueCif();
  const res = await call('etl', 'PUT', `/v1/people/${cif}`, { body: { fullName: 'Phạm Văn Đức', phone: uniquePhone() } });
  expect(res.status).toBe(201);
  return { cif, personId: res.body.personId };
}

const account = (holderExternalId: string, overrides: Record<string, unknown> = {}) => ({
  holderExternalId,
  productType: 'LOAN',
  productName: 'Vay tiêu dùng tín chấp',
  status: 'ACTIVE',
  limitOrPrincipal: 50_000_000,
  outstandingBalance: 32_500_000,
  nextDueDate: '2026-12-15',
  daysPastDue: 0,
  lastPaymentDate: '2026-11-15',
  lastPaymentAmount: 2_450_000,
  openedDate: '2025-06-01',
  ...overrides,
});

const putAccount = (accountNo: string, body: unknown) =>
  call('etl', 'PUT', `/v1/financial-accounts/${encodeURIComponent(accountNo)}`, { body });

const micros = (vnd: number) => vnd * 1_000_000;

describe('PUT /v1/financial-accounts/{accountNo}', () => {
  it('creates the account on its holder with every value and a sync time', async () => {
    const holder = await customer();
    const accountNo = uniqueAccountNo();
    const startedAt = Date.now();

    const res = await putAccount(accountNo, account(holder.cif));

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ financialAccountId: expect.any(String), result: 'created' });
    const stored = await twentyRecord('financialAccounts', res.body.financialAccountId);
    expect(stored).toMatchObject({
      accountNo,
      holderId: holder.personId,
      productType: 'LOAN',
      productName: 'Vay tiêu dùng tín chấp',
      status: 'ACTIVE',
      limitOrPrincipal: { amountMicros: micros(50_000_000), currencyCode: 'VND' },
      outstandingBalance: { amountMicros: micros(32_500_000), currencyCode: 'VND' },
      nextDueDate: '2026-12-15',
      daysPastDue: 0,
      lastPaymentDate: '2026-11-15',
      lastPaymentAmount: { amountMicros: micros(2_450_000), currencyCode: 'VND' },
      openedDate: '2025-06-01',
    });
    expect(Date.parse(stored.lastSyncedAt)).toBeGreaterThanOrEqual(startedAt - 1000);
  });

  it('updates the values that changed and moves the sync time', async () => {
    const holder = await customer();
    const accountNo = uniqueAccountNo();
    const first = await putAccount(accountNo, account(holder.cif));
    const before = await twentyRecord('financialAccounts', first.body.financialAccountId);

    const res = await putAccount(accountNo, account(holder.cif, { outstandingBalance: 30_050_000, daysPastDue: 12 }));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ financialAccountId: first.body.financialAccountId, result: 'updated' });
    const after = await twentyRecord('financialAccounts', first.body.financialAccountId);
    expect(after).toMatchObject({ outstandingBalance: { amountMicros: micros(30_050_000) }, daysPastDue: 12 });
    expect(Date.parse(after.lastSyncedAt)).toBeGreaterThan(Date.parse(before.lastSyncedAt));
  });

  it('reports unchanged for a repeat and leaves the sync time alone', async () => {
    const holder = await customer();
    const accountNo = uniqueAccountNo();
    const body = account(holder.cif);
    const first = await putAccount(accountNo, body);
    const before = await twentyRecord('financialAccounts', first.body.financialAccountId);

    const res = await putAccount(accountNo, body);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ financialAccountId: first.body.financialAccountId, result: 'unchanged' });
    const after = await twentyRecord('financialAccounts', first.body.financialAccountId);
    expect(after.lastSyncedAt).toBe(before.lastSyncedAt);
    expect(after.updatedAt).toBe(before.updatedAt);
  });

  it('moves an account to the holder the extract now names', async () => {
    const first = await customer();
    const second = await customer();
    const accountNo = uniqueAccountNo();
    const created = await putAccount(accountNo, account(first.cif));

    const res = await putAccount(accountNo, account(second.cif));

    expect(res.body.result).toBe('updated');
    expect((await twentyRecord('financialAccounts', created.body.financialAccountId)).holderId).toBe(second.personId);
  });

  it('refuses an unknown holder with 422 PERSON_NOT_RESOLVED and writes nothing', async () => {
    const accountNo = uniqueAccountNo();

    const res = await putAccount(accountNo, account(uniqueCif()));

    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({ code: 'PERSON_NOT_RESOLVED', field: 'holderExternalId' });
    const known = await customer();
    expect((await putAccount(accountNo, account(known.cif))).body.result).toBe('created');
  });

  it.each([
    ['holderExternalId', undefined],
    ['status', 'OVERDUE'],
    ['outstandingBalance', -1],
    ['limitOrPrincipal', 1.5],
    ['daysPastDue', -3],
    ['nextDueDate', '2026-02-30'],
    ['productType', 'MORTGAGE'],
  ])('refuses an invalid or missing %s with 422 naming it', async (field, value) => {
    const holder = await customer();

    const res = await putAccount(uniqueAccountNo(), account(holder.cif, { [field]: value }));

    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_FAILED', field });
  });
});
