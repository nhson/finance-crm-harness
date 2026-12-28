// POST /v1/leads retried with the same Idempotency-Key (issue #6, spec 5.4, SA-03).
import { randomUUID } from 'node:crypto';
import { describe, expect, inject, it } from 'vitest';
import { LeadRequest } from '../../src/domain/lead.js';
import { requestHash } from '../../src/domain/request-hash.js';
import { call, twentyList, twentyRecord } from './facade.js';

const uniquePhone = () => `09${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

const lead = (phone: string) => ({
  fullName: 'Lý Thị Thu',
  phone,
  productType: 'CARD',
  source: 'WEB_FORM',
  note: 'Gọi lại sau 5 giờ chiều',
});

const postLead = (body: unknown, key: string) =>
  call('webform', 'POST', '/v1/leads', { body, headers: { 'idempotency-key': key } });

const opportunitiesFor = (key: string) => twentyList('opportunities', `requestId[eq]:"${key}"`);
const peopleWithPhone = (phone: string) => twentyList('people', `phones.primaryPhoneNumber[eq]:"${phone.slice(1)}"`);

describe('POST /v1/leads with a reused Idempotency-Key', () => {
  it('replays the original response with 200 and changes nothing', async () => {
    const phone = uniquePhone();
    const key = randomUUID();
    const first = await postLead(lead(phone), key);
    const before = await twentyRecord('opportunities', first.body.opportunityId);
    const personBefore = await twentyRecord('people', first.body.personId);

    // The same Lead, with the phone written differently and the keys in another order.
    const { note, ...rest } = lead(`+84 ${phone.slice(1)}`);
    const replay = await postLead({ note, ...rest }, key);

    expect(first.status).toBe(201);
    expect(replay.status).toBe(200);
    expect(replay.body).toEqual(first.body);
    expect(await opportunitiesFor(key)).toHaveLength(1);
    expect(await peopleWithPhone(phone)).toHaveLength(1);
    expect((await twentyRecord('opportunities', first.body.opportunityId)).updatedAt).toBe(before.updatedAt);
    expect((await twentyRecord('people', first.body.personId)).updatedAt).toBe(personBefore.updatedAt);
  });

  it('stores the request hash on the Opportunity', async () => {
    const res = await postLead(lead(uniquePhone()), randomUUID());

    expect((await twentyRecord('opportunities', res.body.opportunityId)).requestHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('refuses the same key with a different body with 409 IDEMPOTENCY_CONFLICT', async () => {
    const phone = uniquePhone();
    const key = randomUUID();
    await postLead(lead(phone), key);

    const res = await postLead({ ...lead(phone), note: 'Một nội dung khác' }, key);

    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: { code: 'IDEMPOTENCY_CONFLICT', message: expect.any(String) } });
    expect(await opportunitiesFor(key)).toHaveLength(1);
  });

  it('turns two identical requests sent at once into one Lead, and gives both callers the same ids', async () => {
    const phone = uniquePhone();
    const key = randomUUID();

    const [a, b] = await Promise.all([postLead(lead(phone), key), postLead(lead(phone), key)]);

    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(a.body).toEqual(b.body);
    expect(await opportunitiesFor(key)).toHaveLength(1);
    expect(await peopleWithPhone(phone)).toHaveLength(1);
  });

  describe('when the first request stopped before linking its Person', () => {
    // Leaves what a claimant that died after creating the Opportunity leaves behind.
    async function unlinkedLead(body: ReturnType<typeof lead>, key: string, ageMs: number) {
      const { url, adminKey } = inject('twenty');
      const res = await fetch(`${url}/rest/opportunities`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${adminKey}` },
        body: JSON.stringify({
          name: 'Thẻ · Lý Thị Thu',
          stage: 'NEW',
          requestId: key,
          requestHash: requestHash(LeadRequest.parse(body)),
          createdAt: new Date(Date.now() - ageMs).toISOString(),
        }),
      });
      return ((await res.json()) as { data: { createOpportunity: { id: string } } }).data.createOpportunity.id;
    }

    it('finishes an abandoned Lead on retry, answering 201', async () => {
      const phone = uniquePhone();
      const key = randomUUID();
      const opportunityId = await unlinkedLead(lead(phone), key, 60_000);

      const res = await postLead(lead(phone), key);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ opportunityId, match: 'new' });
      expect(await twentyRecord('opportunities', opportunityId)).toMatchObject({
        pointOfContactId: res.body.personId,
        personMatch: 'NEW',
      });
    });

    it('asks the caller to retry (503) while the first request may still be working', async () => {
      const phone = uniquePhone();
      const key = randomUUID();
      const opportunityId = await unlinkedLead(lead(phone), key, 0);

      const res = await postLead(lead(phone), key);

      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe('UPSTREAM_UNAVAILABLE');
      expect((await twentyRecord('opportunities', opportunityId)).pointOfContactId).toBeNull();
      expect(await peopleWithPhone(phone)).toHaveLength(0);
    });
  });
});
