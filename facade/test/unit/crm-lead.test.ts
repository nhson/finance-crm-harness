// Leads from the CRM's own App code (caller `crm`, Phase 1b spec 5.2, 6): an open deal is found
// before anything is written, and a repeated request still finds the Lead it created.
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../../src/app.js';
import type { CrmLead } from '../../src/domain/lead.js';
import { createCrmLead } from '../../src/leads/create-lead.js';
import { type NewOpportunity, type TwentyClient, TwentyDuplicate } from '../../src/twenty/client.js';

type Person = { id: string; phone: string; nationalId: string | null };

/** An in-memory Twenty with the few operations a Lead uses; `writes` lists what changed it. */
function fakeTwenty(people: Person[], deals: { id: string; personId: string; productType: string; ownerId: string | null }[] = []) {
  const writes: string[] = [];
  const created: (NewOpportunity & { id: string; personId: string | null; match: any })[] = [];
  const summary = (p: Person) => ({ ...p, email: null, dateOfBirth: null });
  const twenty = {
    findPeopleByPhone: async (phone: string) => people.filter((p) => p.phone === phone).map(summary),
    findPeopleByNationalId: async (id: string) => people.filter((p) => p.nationalId === id).map(summary),
    personExists: async (id: string) => people.some((p) => p.id === id),
    findOpenOpportunity: async (personId: string, productType: string) =>
      deals.find((d) => d.personId === personId && d.productType === productType) ??
      created.filter((d) => d.personId === personId && d.productType === productType).map((d) => ({ id: d.id, ownerId: d.ownerId ?? null }))[0],
    findOpportunityByRequestId: async (key: string) => {
      const found = created.find((d) => d.requestId === key);
      return found && { id: found.id, requestHash: found.requestHash, personId: found.personId, match: found.match, createdAt: new Date() };
    },
    createOpportunity: async (o: NewOpportunity) => {
      if (created.some((d) => d.requestId === o.requestId)) throw new TwentyDuplicate('createOpportunity');
      writes.push('createOpportunity');
      created.push({ ...o, id: randomUUID(), personId: null, match: null });
      return created.at(-1)!.id;
    },
    createPerson: async (p: any) => {
      writes.push('createPerson');
      people.push({ id: randomUUID(), phone: p.phone, nationalId: p.nationalId ?? null });
      return people.at(-1)!.id;
    },
    updatePerson: async () => void writes.push('updatePerson'),
    linkPerson: async (id: string, personId: string, match: string) => {
      Object.assign(created.find((d) => d.id === id)!, { personId, match });
    },
  };
  return { twenty: twenty as unknown as TwentyClient, writes, created };
}

const lead = (over: Partial<CrmLead> = {}): CrmLead => ({ fullName: 'Nguyễn Văn An', phone: '+84912345678', productType: 'LOAN', source: 'HOTLINE', ...over });
const an = { id: 'an', phone: '+84912345678', nationalId: '001099012345' };

describe('a Lead entered by staff', () => {
  it('goes to the given owner, with the referral kept', async () => {
    const { twenty, created } = fakeTwenty([]);
    const answer = await createCrmLead(twenty, lead({ ownerId: 'officer', referredById: 'agent', referralReason: 'Hỏi vay mua xe' }), 'key-00001');
    expect(answer).toMatchObject({ status: 201, body: { match: 'new' } });
    expect(created[0]).toMatchObject({ ownerId: 'officer', referredById: 'agent', referralReason: 'Hỏi vay mua xe' });
  });

  it('from an import is created in the pool', async () => {
    const { twenty, created } = fakeTwenty([]);
    await createCrmLead(twenty, lead({ inImportPool: true }), 'import:import-1:2');
    expect(created[0]).toMatchObject({ inImportPool: true });
  });

  it('is answered "matched" with the open deal and its owner, writing nothing', async () => {
    const { twenty, writes } = fakeTwenty([{ ...an }], [{ id: 'deal', personId: 'an', productType: 'LOAN', ownerId: 'officer' }]);
    // The email would fill an empty field if the Lead were created.
    const answer = await createCrmLead(twenty, lead({ email: 'an@example.test' }), 'key-00001');
    expect(answer).toEqual({ status: 200, body: { personId: 'an', opportunityId: 'deal', match: 'matched', ownerId: 'officer' } });
    expect(writes).toEqual([]);
  });

  it('is created when the open deal is for another product', async () => {
    const { twenty } = fakeTwenty([{ ...an }], [{ id: 'deal', personId: 'an', productType: 'CARD', ownerId: null }]);
    expect(await createCrmLead(twenty, lead(), 'key-00001')).toMatchObject({ status: 201, body: { personId: 'an', match: 'existing' } });
  });

  it('repeated with the same key answers with the Lead it created, not "matched"', async () => {
    const { twenty, created } = fakeTwenty([]);
    const first = await createCrmLead(twenty, lead(), 'key-00001');
    const second = await createCrmLead(twenty, lead(), 'key-00001');
    expect(second).toEqual({ status: 200, body: first.body });
    expect(created).toHaveLength(1);
    expect((await createCrmLead(twenty, lead(), 'key-00002')).body.match).toBe('matched');
  });

  it('finds the deal of whoever holds the national ID, even when the phone points elsewhere too', async () => {
    const relative = { id: 'relative', phone: '+84912345678', nationalId: null };
    const { twenty, writes } = fakeTwenty([{ ...an, phone: '+84987654321' }, relative], [{ id: 'deal', personId: 'an', productType: 'LOAN', ownerId: null }]);
    expect((await createCrmLead(twenty, lead({ nationalId: an.nationalId }), 'key-00001')).body).toMatchObject({ match: 'matched', opportunityId: 'deal' });
    expect(writes).toEqual([]);
  });

  it('for a named Person is attached to them although someone shares the phone, and changes neither', async () => {
    const { twenty, writes, created } = fakeTwenty([{ ...an }, { id: 'relative', phone: an.phone, nationalId: null }]);
    const answer = await createCrmLead(twenty, lead({ personId: 'relative', source: 'REFERRAL' }), 'key-00001');
    expect(answer).toMatchObject({ status: 201, body: { personId: 'relative', match: 'existing' } });
    expect(created[0]!.personId).toBe('relative');
    expect(writes).toEqual(['createOpportunity']);
  });

  it('for a Person who does not exist is refused, writing nothing', async () => {
    const { twenty, writes } = fakeTwenty([]);
    await expect(createCrmLead(twenty, lead({ personId: 'nobody' }), 'key-00001')).rejects.toMatchObject({ code: 'PERSON_NOT_RESOLVED', field: 'personId' });
    expect(writes).toEqual([]);
  });
});

it.each(['personId', 'ownerId', 'referredById', 'referralReason'])('any other caller sending %s is refused', async (field) => {
  const app = await buildApp({ callers: { webform: 'webform-test-key-0123456789' }, twenty: { url: 'http://127.0.0.1:9', apiKey: 'unused' } });
  const res = await app.inject({
    method: 'POST',
    url: '/v1/leads',
    headers: { authorization: 'Bearer webform-test-key-0123456789', 'idempotency-key': 'key-00001' },
    payload: { fullName: 'An', phone: '0912345678', productType: 'LOAN', source: 'WEB_FORM', [field]: randomUUID() },
  });
  await app.close();
  expect(res.statusCode).toBe(422);
  expect(res.json().error.code).toBe('VALIDATION_FAILED');
});
