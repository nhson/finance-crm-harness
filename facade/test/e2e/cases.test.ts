// POST /v1/cases: another system raises a customer matter on a known Person (issue #10, spec 5.4).
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { call, twentyList, twentyRecord } from './facade.js';

const uniquePhone = () => `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
const uniqueCif = () => `CIF-${randomUUID().slice(0, 8)}`;
const uniqueAccountNo = () => `CC-${randomUUID().slice(0, 12)}`;
const uniqueKey = () => `case-${randomUUID()}`;

type Customer = { cif: string; personId: string; phone: string };

async function customer(phone = uniquePhone()): Promise<Customer> {
  const cif = uniqueCif();
  const res = await call('etl', 'PUT', `/v1/people/${cif}`, { body: { fullName: 'Trần Thị Mai', phone } });
  expect(res.status).toBe(201);
  return { cif, personId: res.body.personId, phone };
}

async function accountOf(holder: Customer): Promise<{ accountNo: string; id: string }> {
  const accountNo = uniqueAccountNo();
  const res = await call('etl', 'PUT', `/v1/financial-accounts/${accountNo}`, {
    body: { holderExternalId: holder.cif, productType: 'CARD', status: 'ACTIVE' },
  });
  expect(res.status).toBe(201);
  return { accountNo, id: res.body.financialAccountId };
}

const postCase = (body: unknown, key = uniqueKey()) =>
  call('service', 'POST', '/v1/cases', { body, headers: { 'idempotency-key': key } });

const casesWithKey = (key: string) => twentyList('cases', `requestId[eq]:"${key}"`);

describe('POST /v1/cases', () => {
  it('creates an Open, unassigned Case on the Person and the Financial Account it concerns', async () => {
    const holder = await customer();
    const card = await accountOf(holder);
    const before = Date.now();

    const res = await postCase({
      person: { externalId: holder.cif },
      type: 'CARD_REQUEST',
      subject: 'Khách báo mất thẻ',
      description: 'Khách gọi hotline lúc 21:10, đề nghị khoá thẻ',
      accountNo: card.accountNo,
    });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ caseId: expect.any(String) });
    const stored = await twentyRecord('cases', res.body.caseId);
    expect(stored).toMatchObject({
      subject: 'Khách báo mất thẻ',
      caseType: 'CARD_REQUEST',
      status: 'OPEN',
      personId: holder.personId,
      financialAccountId: card.id,
      ownerId: null,
      closedAt: null,
      resolution: null,
      cause: null,
    });
    expect(stored.description.markdown).toBe('Khách gọi hotline lúc 21:10, đề nghị khoá thẻ');
    expect(new Date(stored.openedAt).getTime()).toBeGreaterThanOrEqual(before - 1_000);
  });

  it('finds the Person by id, or by a phone only they have', async () => {
    const byId = await customer();
    const byPhone = await customer();

    const first = await postCase({ person: { id: byId.personId }, type: 'ENQUIRY', subject: 'Hỏi lãi suất' });
    const second = await postCase({ person: { phone: byPhone.phone.replace(/^0/, '+84') }, type: 'COMPLAINT', subject: 'Phàn nàn' });

    expect(first.status).toBe(201);
    expect((await twentyRecord('cases', first.body.caseId)).personId).toBe(byId.personId);
    expect(second.status).toBe(201);
    expect((await twentyRecord('cases', second.body.caseId)).personId).toBe(byPhone.personId);
  });

  describe('never creates a Person, and never picks one it is unsure of', () => {
    it.each([
      ['an unknown customer ID', () => ({ externalId: uniqueCif() })],
      ['an unknown id', () => ({ id: randomUUID() })],
      ['a phone nobody has', () => ({ phone: uniquePhone() })],
    ])('refuses %s with 422 PERSON_NOT_RESOLVED and writes nothing', async (_, person) => {
      const key = uniqueKey();
      const peopleBefore = await twentyList('people', 'id[is]:NOT_NULL');

      const res = await postCase({ person: person(), type: 'ENQUIRY', subject: 'Hỏi' }, key);

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('PERSON_NOT_RESOLVED');
      expect(await casesWithKey(key)).toEqual([]);
      expect((await twentyList('people', 'id[is]:NOT_NULL')).length).toBe(peopleBefore.length);
    });

    it('refuses a phone shared by two People', async () => {
      const phone = uniquePhone();
      await customer(phone);
      await customer(phone);

      const key = uniqueKey();

      const res = await postCase({ person: { phone }, type: 'ENQUIRY', subject: 'Hỏi' }, key);

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('PERSON_NOT_RESOLVED');
      expect(await casesWithKey(key)).toEqual([]);
    });
  });

  it.each([
    ['does not exist', async () => uniqueAccountNo()],
    ['belongs to someone else', async () => (await accountOf(await customer())).accountNo],
  ])('refuses an accountNo that %s, and writes nothing', async (_, accountNo) => {
    const holder = await customer();
    const key = uniqueKey();

    const res = await postCase({ person: { externalId: holder.cif }, type: 'DISPUTE', subject: 'Tranh chấp', accountNo: await accountNo() }, key);

    expect(res.status).toBe(422);
    // The same answer either way, so a caller cannot probe which account numbers exist.
    expect(res.body.error).toEqual({ code: 'VALIDATION_FAILED', message: 'accountNo is not a Financial Account of this Person', field: 'accountNo' });
    expect(await casesWithKey(key)).toEqual([]);
  });

  it.each([
    ['two ways to find the Person', { person: { id: randomUUID(), phone: '0912345678' }, type: 'ENQUIRY', subject: 'x' }, 'person'],
    ['no way to find the Person', { person: {}, type: 'ENQUIRY', subject: 'x' }, 'person'],
    ['a type that does not exist', { person: { externalId: 'CIF-1' }, type: 'PRAISE', subject: 'x' }, 'type'],
    ['an empty subject', { person: { externalId: 'CIF-1' }, type: 'ENQUIRY', subject: ' ' }, 'subject'],
    ['a bad phone for the Person', { person: { phone: '123' }, type: 'ENQUIRY', subject: 'x' }, 'person.phone'],
    ['an unknown way to find the Person', { person: { name: 'An' }, type: 'ENQUIRY', subject: 'x' }, 'person.name'],
  ])('refuses %s with 422 VALIDATION_FAILED', async (_, body, field) => {
    const res = await postCase(body);

    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_FAILED', field });
  });

  it('requires an Idempotency-Key', async () => {
    const res = await call('service', 'POST', '/v1/cases', { body: { person: { externalId: 'CIF-1' }, type: 'ENQUIRY', subject: 'x' } });

    expect(res.status).toBe(422);
    expect(res.body.error.field).toBe('Idempotency-Key');
  });

  describe('idempotency', () => {
    it('replays the same key and body with 200 and the same Case, creating nothing', async () => {
      const holder = await customer();
      const key = uniqueKey();
      const body = { person: { phone: holder.phone }, type: 'REQUEST', subject: 'Đổi hạn mức' };

      const first = await postCase(body, key);
      // The same request with the phone written another way is the same request.
      const again = await postCase({ ...body, person: { phone: holder.phone.replace(/^0/, '+84') } }, key);

      expect(first.status).toBe(201);
      expect(again.status).toBe(200);
      expect(again.body).toEqual(first.body);
      expect(await casesWithKey(key)).toHaveLength(1);
    });

    it('replays even after the Person it found has changed', async () => {
      const holder = await customer();
      const key = uniqueKey();
      const body = { person: { phone: holder.phone }, type: 'ENQUIRY', subject: 'Hỏi phí thường niên' };
      const first = await postCase(body, key);
      await call('etl', 'PUT', `/v1/people/${holder.cif}`, { body: { fullName: 'Trần Thị Mai', phone: uniquePhone() } });

      const again = await postCase(body, key);

      expect(again.status).toBe(200);
      expect(again.body).toEqual(first.body);
    });

    it('refuses the same key with a different body with 409 IDEMPOTENCY_CONFLICT', async () => {
      const holder = await customer();
      const key = uniqueKey();
      await postCase({ person: { externalId: holder.cif }, type: 'REQUEST', subject: 'Đổi hạn mức' }, key);

      const res = await postCase({ person: { externalId: holder.cif }, type: 'COMPLAINT', subject: 'Đổi hạn mức' }, key);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('IDEMPOTENCY_CONFLICT');
      expect(await casesWithKey(key)).toHaveLength(1);
    });

    it('creates one Case when the same request arrives several times at once', async () => {
      const holder = await customer();
      const key = uniqueKey();
      const body = { person: { externalId: holder.cif }, type: 'HARDSHIP', subject: 'Xin giãn nợ' };

      const answers = await Promise.all(Array.from({ length: 5 }, () => postCase(body, key)));

      expect(answers.map((a) => a.status).sort()).toEqual([200, 200, 200, 200, 201]);
      expect(new Set(answers.map((a) => a.body.caseId)).size).toBe(1);
      expect(await casesWithKey(key)).toHaveLength(1);
    });
  });
});
