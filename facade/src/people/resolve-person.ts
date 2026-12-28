// Finds or creates the Person a request is about (spec 5.3, ADR 0005), using the pure decision
// in domain/matching.ts and the Twenty client for lookups and writes. What happens to an existing
// Person depends on the caller (a policy): a Lead only fills empty fields; the ETL overwrites and
// adopts.
import { decideMatch, type PersonMatch } from '../domain/matching.js';
import { type NewPerson, type PersonSummary, type PersonUpdate, type TwentyClient, TwentyDuplicate } from '../twenty/client.js';

export type ResolvedPerson = { personId: string; match: PersonMatch };

export type ExistingPersonPolicy = {
  /** What to write on the matched Person. */
  update(existing: PersonSummary): PersonUpdate;
  /** A reason the match is really someone else (the match then counts as ambiguous), if any. */
  conflict?(existing: PersonSummary): string | undefined;
};

/**
 * Looks up, decides and writes. If a concurrent request took a unique value (national ID,
 * customer ID) between the lookup and the write, Twenty's unique constraint refuses the write; the
 * lookup then sees that Person, so deciding once more gives the right answer. Two concurrent first
 * requests for one phone can still create two People: phone is not unique (known limit).
 */
export async function resolvePerson(twenty: TwentyClient, person: NewPerson, policy: ExistingPersonPolicy): Promise<ResolvedPerson> {
  try {
    return await resolveOnce(twenty, person, policy);
  } catch (error) {
    if (!(error instanceof TwentyDuplicate)) throw error;
    return resolveOnce(twenty, person, policy);
  }
}

async function resolveOnce(twenty: TwentyClient, person: NewPerson, policy: ExistingPersonPolicy): Promise<ResolvedPerson> {
  const [byPhone, byNationalId] = await Promise.all([
    twenty.findPeopleByPhone(person.phone),
    person.nationalId ? twenty.findPeopleByNationalId(person.nationalId) : Promise.resolve([]),
  ]);
  const decision = decideMatch({ byPhone, byNationalId: byNationalId.map((p) => p.id), nationalId: person.nationalId });

  if (decision.kind === 'existing') {
    const existing = [...byPhone, ...byNationalId].find((p) => p.id === decision.personId)!;
    const conflict = policy.conflict?.(existing);
    if (!conflict) {
      await twenty.updatePerson(existing.id, policy.update(existing));
      return { personId: existing.id, match: 'existing' };
    }
    return createFlagged(twenty, person, conflict, byNationalId.length > 0);
  }
  if (decision.kind === 'ambiguous') return createFlagged(twenty, person, decision.reviewNote, decision.nationalIdTaken);
  return { personId: await twenty.createPerson(person), match: 'new' };
}

async function createFlagged(twenty: TwentyClient, person: NewPerson, reviewNote: string, nationalIdTaken: boolean): Promise<ResolvedPerson> {
  const personId = await twenty.createPerson({
    ...person,
    nationalId: nationalIdTaken ? undefined : person.nationalId,
    reviewNote,
  });
  return { personId, match: 'ambiguous' };
}
