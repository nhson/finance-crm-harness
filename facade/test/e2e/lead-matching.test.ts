// POST /v1/leads: a Lead for someone already known (issue #5, spec 5.3, ADR 0005).
import { randomUUID } from 'node:crypto';
import { describe, expect, inject, it } from 'vitest';
import { createTwentyClient } from '../../src/twenty/client.js';
import { call, twentyList, twentyRecord } from './facade.js';

const uniquePhone = () => `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
const uniqueNationalId = () => String(Math.floor(Math.random() * 1e12)).padStart(12, '0');

const postLead = (body: Record<string, unknown>) =>
  call('webform', 'POST', '/v1/leads', {
    body: { productType: 'LOAN', source: 'WEB_FORM', ...body },
    headers: { 'idempotency-key': randomUUID() },
  });

const peopleWithPhone = (phone: string) =>
  twentyList('people', `phones.primaryPhoneNumber[eq]:"${phone.slice(1)}"`);

describe('POST /v1/leads, known People', () => {
  it('attaches a Lead with a known phone to that Person, and fills in what the Person lacks', async () => {
    const phone = uniquePhone();
    const first = await postLead({ fullName: 'Phạm Minh Đức', phone });
    const nationalId = uniqueNationalId();

    const res = await postLead({ fullName: 'Phạm Minh Đức', phone, nationalId, email: 'duc@example.com' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ personId: first.body.personId, match: 'existing' });
    expect(await peopleWithPhone(phone)).toHaveLength(1);
    const person = await twentyRecord('people', first.body.personId);
    expect(person).toMatchObject({ nationalId, emails: { primaryEmail: 'duc@example.com' } });
    const opportunity = await twentyRecord('opportunities', res.body.opportunityId);
    expect(opportunity.pointOfContactId).toBe(first.body.personId);
  });

  it('never overwrites what the Person already has', async () => {
    const phone = uniquePhone();
    const first = await postLead({ fullName: 'Võ Thị Hoa', phone, email: 'hoa@example.com' });

    await postLead({ fullName: 'Võ Thị Hoa', phone, email: 'other@example.com' });

    expect((await twentyRecord('people', first.body.personId)).emails.primaryEmail).toBe('hoa@example.com');
  });

  it('lets two different People share an email (it is not an identity)', async () => {
    const first = await postLead({ fullName: 'Mai Văn Long', phone: uniquePhone(), email: 'gia.dinh.mai@example.com' });

    const second = await postLead({ fullName: 'Mai Thị Hằng', phone: uniquePhone(), email: 'gia.dinh.mai@example.com' });

    expect(second.status).toBe(201);
    expect(second.body.match).toBe('new');
    expect(second.body.personId).not.toBe(first.body.personId);
  });

  it('attaches a Lead with a known national ID and a new phone to that Person', async () => {
    const nationalId = uniqueNationalId();
    const first = await postLead({ fullName: 'Đặng Văn Hùng', phone: uniquePhone(), nationalId });

    const res = await postLead({ fullName: 'Đặng Văn Hùng', phone: uniquePhone(), nationalId });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ personId: first.body.personId, match: 'existing' });
  });

  it('flags a new Person for review when the phone belongs to someone with a different national ID', async () => {
    const phone = uniquePhone();
    const holder = await postLead({ fullName: 'Hồ Văn Sơn', phone, nationalId: uniqueNationalId() });
    const nationalId = uniqueNationalId();

    const res = await postLead({ fullName: 'Hồ Thị Mai', phone, nationalId });

    expect(res.body.match).toBe('ambiguous');
    expect(res.body.personId).not.toBe(holder.body.personId);
    expect(await twentyRecord('people', res.body.personId)).toMatchObject({
      needsReview: true,
      reviewNote: 'Số điện thoại trùng với khách hàng có số căn cước công dân khác',
      nationalId,
    });
  });

  it('flags a new Person for review when the phone matches several People', async () => {
    const phone = uniquePhone();
    // Two People with one phone can only come from outside the facade (e.g. typed in by hand).
    const { url, adminKey } = inject('twenty');
    const twenty = createTwentyClient({ url, apiKey: adminKey });
    const e164 = `+84${phone.slice(1)}`;
    const existing = [await twenty.createPerson({ fullName: 'Ngô Văn Tâm', phone: e164 }), await twenty.createPerson({ fullName: 'Ngô Thị Tâm', phone: e164 })];

    const res = await postLead({ fullName: 'Ngô Văn Tâm', phone });

    expect(res.status).toBe(201);
    expect(res.body.match).toBe('ambiguous');
    expect(existing).not.toContain(res.body.personId);
    expect(await twentyRecord('people', res.body.personId)).toMatchObject({ needsReview: true, reviewNote: 'Số điện thoại trùng với 2 khách hàng' });
  });

  it('flags a new Person for review when the phone and national ID point to different People', async () => {
    const phone = uniquePhone();
    const nationalId = uniqueNationalId();
    const byPhone = await postLead({ fullName: 'Bùi Thị Lan', phone });
    const byId = await postLead({ fullName: 'Bùi Thị Lan', phone: uniquePhone(), nationalId });

    const res = await postLead({ fullName: 'Bùi Thị Lan', phone, nationalId });

    expect(res.status).toBe(201);
    expect(res.body.match).toBe('ambiguous');
    expect([byPhone.body.personId, byId.body.personId]).not.toContain(res.body.personId);
    const flagged = await twentyRecord('people', res.body.personId);
    expect(flagged).toMatchObject({ needsReview: true, reviewNote: 'Số điện thoại và số căn cước công dân thuộc về hai khách hàng khác nhau' });
    // The national ID belongs to someone else, and stays unique (ADR 0005).
    expect(flagged.nationalId || null).toBeNull();
  });
});
