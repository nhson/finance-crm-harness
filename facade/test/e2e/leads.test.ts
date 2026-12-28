// POST /v1/leads against the live stack (issue #4: the "Person is new" path).
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { call, twentyRecord } from './facade.js';

// A phone no other test uses, so the Person is always new.
const uniquePhone = () => `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

const postLead = (body: unknown, idempotencyKey: string | null = randomUUID()) =>
  call('webform', 'POST', '/v1/leads', {
    body,
    headers: idempotencyKey === null ? {} : { 'idempotency-key': idempotencyKey },
  });

describe('POST /v1/leads, new Person', () => {
  it('creates the Person and a New, unassigned Opportunity', async () => {
    const phone = uniquePhone();
    const key = randomUUID();

    const res = await postLead(
      {
        fullName: 'Nguyễn Văn An',
        phone: `${phone.slice(0, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}`,
        productType: 'LOAN',
        source: 'WEB_FORM',
        email: 'an.nguyen@example.com',
        productName: 'Vay tiêu dùng tín chấp',
        amount: 50_000_000,
        note: 'Muốn vay 50 triệu trong 24 tháng',
      },
      key,
    );

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ personId: expect.any(String), opportunityId: expect.any(String), match: 'new' });

    const person = await twentyRecord('people', res.body.personId);
    expect(person.phones).toMatchObject({ primaryPhoneCallingCode: '+84', primaryPhoneNumber: phone.slice(1) });
    expect(person.emails.primaryEmail).toBe('an.nguyen@example.com');
    expect(person.needsReview).toBe(false);

    // No owner check: the facade creates the Lead unowned, and Lead routing (Phase 1a spec 5.1)
    // assigns one within a second, so either may be seen here (lead-routing.test.ts covers it).
    const opportunity = await twentyRecord('opportunities', res.body.opportunityId);
    expect(opportunity).toMatchObject({
      name: 'Khoản vay · Nguyễn Văn An',
      stage: 'NEW',
      pointOfContactId: res.body.personId,
      productType: 'LOAN',
      productName: 'Vay tiêu dùng tín chấp',
      source: 'WEB_FORM',
      amount: { amountMicros: 50_000_000_000_000, currencyCode: 'VND' },
      requestId: key,
      note: 'Muốn vay 50 triệu trong 24 tháng',
    });
  });

  it('names a Card Opportunity "Thẻ · {name}" and accepts a Lead with only the required fields', async () => {
    const res = await postLead({ fullName: 'Trần Thị Bình', phone: uniquePhone(), productType: 'CARD', source: 'HOTLINE' });

    expect(res.status).toBe(201);
    const opportunity = await twentyRecord('opportunities', res.body.opportunityId);
    expect(opportunity).toMatchObject({ name: 'Thẻ · Trần Thị Bình', productType: 'CARD', source: 'HOTLINE', stage: 'NEW' });
  });
});

describe('POST /v1/leads, invalid requests', () => {
  const valid = () => ({ fullName: 'Lê Văn Cường', phone: uniquePhone(), productType: 'LOAN', source: 'WEB_FORM' });

  it.each(['fullName', 'phone', 'productType', 'source'])('refuses a Lead without %s with 422 naming it', async (field) => {
    const body: Record<string, unknown> = valid();
    delete body[field];

    const res = await postLead(body);

    expect(res.status).toBe(422);
    expect(res.body).toEqual({ error: { code: 'VALIDATION_FAILED', message: expect.any(String), field } });
  });

  it.each([
    ['productType', 'Loan'],
    ['source', 'FACEBOOK'],
    ['nationalId', '12345'],
    ['amount', -1],
  ])('refuses an invalid %s with 422 naming it', async (field, value) => {
    const res = await postLead({ ...valid(), [field]: value });

    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_FAILED', field });
  });

  it('refuses an invalid phone with 422 on phone', async () => {
    const res = await postLead({ ...valid(), phone: '12345' });

    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_FAILED', field: 'phone' });
  });

  it('refuses a request without an Idempotency-Key with 422 on Idempotency-Key', async () => {
    const res = await postLead(valid(), null);

    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_FAILED', field: 'Idempotency-Key' });
  });
});
