// PUT /v1/people/{externalId}: the ETL keeps People in step with the source system (issue #7).
import { randomUUID } from 'node:crypto';
import { describe, expect, inject, it } from 'vitest';
import { createTwentyClient } from '../../src/twenty/client.js';
import { call, twentyList, twentyRecord } from './facade.js';

const uniquePhone = () => `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
const uniqueNationalId = () => String(Math.floor(Math.random() * 1e12)).padStart(12, '0');
const uniqueCif = () => `CIF-${randomUUID().slice(0, 8)}`;

const customer = (overrides: Record<string, unknown> = {}) => ({
  fullName: 'Trần Thị Bình',
  phone: uniquePhone(),
  nationalId: uniqueNationalId(),
  email: 'binh.tran@example.com',
  dateOfBirth: '1988-04-12',
  province: 'HO_CHI_MINH',
  ...overrides,
});

const putPerson = (externalId: string, body: unknown) =>
  call('etl', 'PUT', `/v1/people/${encodeURIComponent(externalId)}`, { body });

const postLead = (body: Record<string, unknown>) =>
  call('webform', 'POST', '/v1/leads', {
    body: { productType: 'LOAN', source: 'WEB_FORM', ...body },
    headers: { 'idempotency-key': randomUUID() },
  });

describe('PUT /v1/people/{externalId}', () => {
  it('creates a new customer with its customer ID and every field', async () => {
    const cif = uniqueCif();
    const body = customer();

    const res = await putPerson(cif, body);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ personId: expect.any(String), match: 'new', result: 'created' });
    expect(await twentyRecord('people', res.body.personId)).toMatchObject({
      externalId: cif,
      name: { firstName: body.fullName },
      phones: { primaryPhoneCallingCode: '+84', primaryPhoneNumber: body.phone.slice(1) },
      nationalId: body.nationalId,
      emails: { primaryEmail: body.email },
      dateOfBirth: body.dateOfBirth,
      province: 'HO_CHI_MINH',
      needsReview: false,
    });
  });

  it('overwrites the given fields of a known customer', async () => {
    const cif = uniqueCif();
    const first = await putPerson(cif, customer());

    const res = await putPerson(cif, customer({ fullName: 'Trần Thị Bình An', email: 'binh.an@example.com', province: 'HA_NOI' }));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ personId: first.body.personId, match: 'externalId', result: 'updated' });
    expect(await twentyRecord('people', first.body.personId)).toMatchObject({
      name: { firstName: 'Trần Thị Bình An' },
      emails: { primaryEmail: 'binh.an@example.com' },
      province: 'HA_NOI',
    });
  });

  it('changes nothing when the same body is sent twice', async () => {
    const cif = uniqueCif();
    const body = customer();
    const first = await putPerson(cif, body);
    const before = await twentyRecord('people', first.body.personId);

    const again = await putPerson(cif, body);

    expect(again.status).toBe(200);
    expect(again.body).toEqual({ personId: first.body.personId, match: 'externalId', result: 'unchanged' });
    expect((await twentyRecord('people', first.body.personId)).updatedAt).toBe(before.updatedAt);
  });

  it('adopts a Person first created from a Lead, joining the Lead to the customer record', async () => {
    const phone = uniquePhone();
    const lead = await postLead({ fullName: 'Trần T. Bình', phone });
    const cif = uniqueCif();

    const res = await putPerson(cif, customer({ phone }));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ personId: lead.body.personId, match: 'existing', result: 'updated' });
    expect(await twentyRecord('people', lead.body.personId)).toMatchObject({
      externalId: cif,
      name: { firstName: 'Trần Thị Bình' },
    });
    expect(await twentyList('people', `phones.primaryPhoneNumber[eq]:"${phone.slice(1)}"`)).toHaveLength(1);
  });

  it('flags a new customer for review when the phone matches several People', async () => {
    const phone = uniquePhone();
    const { url, adminKey } = inject('twenty');
    const twenty = createTwentyClient({ url, apiKey: adminKey });
    await twenty.createPerson({ fullName: 'Một', phone: `+84${phone.slice(1)}` });
    await twenty.createPerson({ fullName: 'Hai', phone: `+84${phone.slice(1)}` });
    const cif = uniqueCif();

    const res = await putPerson(cif, customer({ phone }));

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ match: 'ambiguous', result: 'created' });
    expect(await twentyRecord('people', res.body.personId)).toMatchObject({
      externalId: cif,
      needsReview: true,
      reviewNote: 'Số điện thoại trùng với 2 khách hàng',
    });
  });

  it('never adopts a Person who is already another customer', async () => {
    const phone = uniquePhone();
    const other = await putPerson(uniqueCif(), customer({ phone, nationalId: undefined }));
    const cif = uniqueCif();

    const res = await putPerson(cif, customer({ phone, nationalId: undefined }));

    expect(res.status).toBe(201);
    expect(res.body.match).toBe('ambiguous');
    expect(res.body.personId).not.toBe(other.body.personId);
    expect(await twentyRecord('people', res.body.personId)).toMatchObject({
      externalId: cif,
      needsReview: true,
      reviewNote: 'Matches a person with a different customer ID',
    });
  });

  it('leaves a national ID held by another Person off a known customer, flags them, and a repeat writes nothing', async () => {
    const taken = uniqueNationalId();
    const holder = await putPerson(uniqueCif(), customer({ nationalId: taken }));
    const cif = uniqueCif();
    const body = customer();
    const first = await putPerson(cif, body);

    const res = await putPerson(cif, { ...body, nationalId: taken });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ personId: first.body.personId, match: 'externalId', result: 'updated' });
    const flagged = await twentyRecord('people', first.body.personId);
    expect(flagged).toMatchObject({ nationalId: body.nationalId, needsReview: true, reviewNote: 'Số căn cước công dân đã thuộc về khách hàng khác' });
    expect((await twentyRecord('people', holder.body.personId)).nationalId).toBe(taken);

    const again = await putPerson(cif, { ...body, nationalId: taken });

    expect(again.status).toBe(200);
    expect((await twentyRecord('people', first.body.personId)).updatedAt).toBe(flagged.updatedAt);
  });

  it('repeats an ambiguous customer whose national ID is taken with 200 and no writes', async () => {
    const phone = uniquePhone();
    const taken = uniqueNationalId();
    await putPerson(uniqueCif(), customer({ nationalId: taken }));
    await postLead({ fullName: 'Người khác', phone });
    const cif = uniqueCif();
    const body = customer({ phone, nationalId: taken });
    const first = await putPerson(cif, body);
    expect(first.body.match).toBe('ambiguous');
    const before = await twentyRecord('people', first.body.personId);

    const again = await putPerson(cif, body);

    expect(again.status).toBe(200);
    expect(again.body).toEqual({ personId: first.body.personId, match: 'externalId', result: 'unchanged' });
    expect((await twentyRecord('people', first.body.personId)).updatedAt).toBe(before.updatedAt);
  });

  it('adopts a Person found by national ID when the phone is new', async () => {
    const nationalId = uniqueNationalId();
    const lead = await postLead({ fullName: 'Trần T. Bình', phone: uniquePhone(), nationalId });
    const cif = uniqueCif();

    const res = await putPerson(cif, customer({ nationalId }));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ personId: lead.body.personId, match: 'existing', result: 'updated' });
    expect((await twentyRecord('people', lead.body.personId)).externalId).toBe(cif);
  });

  it.each([
    ['fullName', undefined],
    ['phone', '12345'],
    ['province', 'Thành phố Hồ Chí Minh'],
    ['dateOfBirth', '1988-02-30'],
    ['nationalId', '12345'],
    ['email', 'not-an-email'],
  ])('refuses an invalid or missing %s with 422 naming it', async (field, value) => {
    const res = await putPerson(uniqueCif(), customer({ [field]: value }));

    expect(res.status).toBe(422);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_FAILED', field });
  });
});
