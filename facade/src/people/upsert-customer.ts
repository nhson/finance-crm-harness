// PUT /v1/people/{externalId} (spec 5.4): the ETL keeps a Person in step with the source system,
// which is the truth for these fields.
//   - A Person with this customer ID: overwrite the fields that differ (nothing written if none).
//   - Otherwise match (5.3): adopt an existing Person (set its customer ID and overwrite), or create
//     one, flagged for review when the match is ambiguous or the Person is another customer.
import { changedFields, customerIdConflict } from '../domain/customer-sync.js';
import type { Customer } from '../domain/customer.js';
import type { PersonMatch } from '../domain/matching.js';
import { type PersonSummary, type PersonUpdate, type TwentyClient, TwentyDuplicate } from '../twenty/client.js';
import { resolvePerson } from './resolve-person.js';

export type CustomerResult = {
  status: 200 | 201;
  /** `result` lets the ETL count created, updated and unchanged People (SA-03). */
  body: { personId: string; match: PersonMatch | 'externalId'; result: 'created' | 'updated' | 'unchanged' };
};

/**
 * Known limit: two concurrent requests with different customer IDs that match the same Person
 * (one created from a Lead) can both adopt it; the later customer ID wins. The pipeline sends each
 * customer ID once per run, so this needs two customers sharing a phone in one extract.
 */
export async function upsertCustomer(twenty: TwentyClient, externalId: string, customer: Customer): Promise<CustomerResult> {
  try {
    return await upsertOnce(twenty, externalId, customer);
  } catch (error) {
    // A concurrent request created this customer between our lookup and write: it is now known.
    if (!(error instanceof TwentyDuplicate)) throw error;
    return upsertOnce(twenty, externalId, customer);
  }
}

async function upsertOnce(twenty: TwentyClient, externalId: string, customer: Customer): Promise<CustomerResult> {
  const known = await twenty.findPersonByExternalId(externalId);
  if (known) {
    const patch = await withoutTakenNationalId(twenty, known, changedFields(known, customer));
    await twenty.updatePerson(known.id, patch);
    const result = Object.keys(patch).length === 0 ? 'unchanged' : 'updated';
    return { status: 200, body: { personId: known.id, match: 'externalId', result } };
  }

  const resolved = await resolvePerson(twenty, { ...customer, externalId }, {
    conflict: (existing) => customerIdConflict(existing, externalId),
    update: (existing) => ({ externalId, ...changedFields(existing, customer) }),
  });
  // Adopting always writes the customer ID, so an adopted Person is updated.
  if (resolved.match === 'existing') return { status: 200, body: { ...resolved, result: 'updated' } };
  return { status: 201, body: { ...resolved, result: 'created' } };
}

const NATIONAL_ID_TAKEN = 'Số căn cước công dân đã thuộc về khách hàng khác';

// nationalId is unique (ADR 0005): a national ID another Person holds is left off this customer,
// who is flagged for review instead. Flagging is written once, so a daily repeat writes nothing.
async function withoutTakenNationalId(twenty: TwentyClient, known: PersonSummary, patch: PersonUpdate): Promise<PersonUpdate> {
  if (!patch.nationalId) return patch;
  const holders = await twenty.findPeopleByNationalId(patch.nationalId);
  if (!holders.some((p) => p.id !== known.id)) return patch;
  const { nationalId: _taken, ...rest } = patch;
  return known.needsReview ? rest : { ...rest, reviewNote: NATIONAL_ID_TAKEN };
}
