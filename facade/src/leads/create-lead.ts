// Creating a Lead exactly once per Idempotency-Key (spec 5.4, SA-03), with no state in the facade.
//
// The Opportunity is created first, carrying the key in its unique requestId: Twenty's unique
// constraint lets exactly one request claim the key. Only the claimant then finds or creates the
// Person and links it, so concurrent duplicates never create a second Person. Any other request
// with the key compares the body hash: different gives 409; the same replays the original answer
// (200) once the claimant has linked the Person.
//
// A claimant that stopped before linking leaves a Lead without a Person. A retry waits briefly;
// if the Lead is still unlinked and old enough that its claimant must have given up, the retry
// finishes it (201, since it does the writing). Otherwise it asks the caller to retry (503), so a
// slow claimant and a retry never both create a Person.
import type { CrmLead, Lead } from '../domain/lead.js';
import type { PersonMatch } from '../domain/matching.js';
import { decideMatch, fillEmpty } from '../domain/matching.js';
import { PRODUCT_LABEL } from '../domain/opportunity.js';
import { assertSameRequest, requestHash } from '../domain/request-hash.js';
import { ApiError } from '../errors.js';
import { resolvePerson, type ResolvedPerson } from '../people/resolve-person.js';
import { type RequestedOpportunity, type TwentyClient, TwentyDuplicate } from '../twenty/client.js';

export type LeadAnswer = { personId: string; opportunityId: string; match: PersonMatch };
/** The Person already has an open deal for this product: nothing was created (caller `crm`). */
export type MatchedAnswer = { personId: string; opportunityId: string; match: 'matched'; ownerId: string | null };
export type LeadResult = { status: 200 | 201; body: LeadAnswer | MatchedAnswer };

// How long a retry waits for the claimant to link the Person.
const LINK_WAIT_MS = 5_000;
const LINK_POLL_MS = 100;
// An unlinked Lead older than this was abandoned: its claimant's Twenty calls have all timed out.
export const ABANDONED_AFTER_MS = 30_000;

const answer = (status: 200 | 201, opportunityId: string, { personId, match }: ResolvedPerson): LeadResult => ({
  status,
  body: { personId, opportunityId, match },
});

/**
 * A Lead that staff enter, refer or import (ADR 0016). An open deal of the same Person for the
 * same product is looked for before anything is written, so a match leaves no trace. The key is
 * looked up first: a repeated request must find the Lead it created, not be told it is in the way.
 */
export async function createCrmLead(twenty: TwentyClient, lead: CrmLead, idempotencyKey: string): Promise<LeadResult> {
  if (!(await twenty.findOpportunityByRequestId(idempotencyKey))) {
    const personId = lead.personId ?? (await knownPerson(twenty, lead));
    if (lead.personId && !(await twenty.personExists(lead.personId))) {
      throw new ApiError('PERSON_NOT_RESOLVED', 'No Person has this id', 'personId');
    }
    const open = personId ? await twenty.findOpenOpportunity(personId, lead.productType) : undefined;
    if (open) return { status: 200, body: { personId: personId!, opportunityId: open.id, match: 'matched', ownerId: open.ownerId } };
  }
  return createLead(twenty, lead, idempotencyKey);
}

/** The Person the Lead would be attached to; or, when the match is ambiguous, whoever holds its national ID. */
async function knownPerson(twenty: TwentyClient, lead: Lead): Promise<string | undefined> {
  const [byPhone, byNationalId] = await Promise.all([
    twenty.findPeopleByPhone(lead.phone),
    lead.nationalId ? twenty.findPeopleByNationalId(lead.nationalId) : Promise.resolve([]),
  ]);
  const decision = decideMatch({ byPhone, byNationalId: byNationalId.map((p) => p.id), nationalId: lead.nationalId });
  return decision.kind === 'existing' ? decision.personId : byNationalId[0]?.id;
}

export async function createLead(twenty: TwentyClient, lead: Lead | CrmLead, idempotencyKey: string): Promise<LeadResult> {
  const hash = requestHash(lead);
  let opportunityId: string;
  try {
    opportunityId = await twenty.createOpportunity({
      name: `${PRODUCT_LABEL[lead.productType]} · ${lead.fullName}`,
      productType: lead.productType,
      source: lead.source,
      requestId: idempotencyKey,
      requestHash: hash,
      productName: lead.productName,
      amount: lead.amount,
      note: lead.note,
      ...('ownerId' in lead ? { ownerId: lead.ownerId } : {}),
      ...('referredById' in lead ? { referredById: lead.referredById } : {}),
      ...('referralReason' in lead ? { referralReason: lead.referralReason } : {}),
      ...('inImportPool' in lead ? { inImportPool: lead.inImportPool } : {}),
    });
  } catch (error) {
    if (!(error instanceof TwentyDuplicate)) throw error;
    return retry(twenty, lead, idempotencyKey, hash);
  }
  return answer(201, opportunityId, await resolveAndLinkPerson(twenty, opportunityId, lead));
}

async function resolveAndLinkPerson(twenty: TwentyClient, opportunityId: string, lead: Lead | CrmLead): Promise<ResolvedPerson> {
  if ('personId' in lead && lead.personId) {
    await twenty.linkPerson(opportunityId, lead.personId, 'existing');
    return { personId: lead.personId, match: 'existing' };
  }
  const resolved = await resolvePerson(
    twenty,
    { fullName: lead.fullName, phone: lead.phone, email: lead.email, nationalId: lead.nationalId },
    // A Lead never overwrites: it only fills what the Person lacks (spec 5.3).
    { update: (existing) => fillEmpty(existing, { nationalId: lead.nationalId, email: lead.email }) },
  );
  await twenty.linkPerson(opportunityId, resolved.personId, resolved.match);
  return resolved;
}

async function findByKey(twenty: TwentyClient, idempotencyKey: string): Promise<RequestedOpportunity> {
  const found = await twenty.findOpportunityByRequestId(idempotencyKey);
  if (!found) throw new ApiError('UPSTREAM_UNAVAILABLE', 'The Lead for this Idempotency-Key is not visible yet; retry');
  return found;
}

async function retry(twenty: TwentyClient, lead: Lead | CrmLead, idempotencyKey: string, hash: string): Promise<LeadResult> {
  let original = await findByKey(twenty, idempotencyKey);
  assertSameRequest(original.requestHash, hash);

  const deadline = Date.now() + LINK_WAIT_MS;
  while (!isLinked(original) && Date.now() < deadline && !isAbandoned(original)) {
    await new Promise((resolve) => setTimeout(resolve, LINK_POLL_MS));
    original = await findByKey(twenty, idempotencyKey);
  }
  if (isLinked(original)) return answer(200, original.id, original);
  if (isAbandoned(original)) return answer(201, original.id, await resolveAndLinkPerson(twenty, original.id, lead));
  throw new ApiError('UPSTREAM_UNAVAILABLE', 'The first request with this Idempotency-Key is still being processed; retry shortly');
}

const isLinked = (o: RequestedOpportunity): o is RequestedOpportunity & ResolvedPerson =>
  o.personId !== null && o.match !== null;

const isAbandoned = (o: RequestedOpportunity) => Date.now() - o.createdAt.getTime() > ABANDONED_AFTER_MS;
