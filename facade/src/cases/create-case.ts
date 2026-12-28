// Creating a Case exactly once per Idempotency-Key (spec 5.4, SA-03), with no state in the facade.
//
// Everything is looked up before anything is written: the Person (by id, customer ID or a phone
// only they have) and, if given, the Financial Account, which must be theirs. A request that
// cannot be placed is refused and writes nothing; Cases never create People. The Case is then
// created in one write, already linked, carrying the key in its unique requestId: Twenty's
// unique constraint lets exactly one of several concurrent requests create it. Any other request
// with the key compares the body hash: the same replays the original Case (200), a different
// one gives 409.
import type { Case, PersonReference } from '../domain/case.js';
import { assertSameRequest, requestHash } from '../domain/request-hash.js';
import { ApiError } from '../errors.js';
import { type TwentyClient, TwentyDuplicate } from '../twenty/client.js';

export type CaseResult = { status: 200 | 201; body: { caseId: string } };

export async function createCase(twenty: TwentyClient, request: Case, idempotencyKey: string): Promise<CaseResult> {
  const hash = requestHash(request);
  const earlier = await replay(twenty, idempotencyKey, hash);
  if (earlier) return earlier;

  const personId = await resolvePersonId(twenty, request.person);
  const financialAccountId = request.accountNo ? await accountIdHeldBy(twenty, personId, request.accountNo) : undefined;
  try {
    const caseId = await twenty.createCase({
      subject: request.subject,
      caseType: request.type,
      description: request.description,
      cardRequestReason: request.cardRequestReason,
      personId,
      financialAccountId,
      requestId: idempotencyKey,
      requestHash: hash,
    });
    return { status: 201, body: { caseId } };
  } catch (error) {
    if (!(error instanceof TwentyDuplicate)) throw error;
    // Another request with this key created its Case in the meantime.
    const winner = await replay(twenty, idempotencyKey, hash);
    if (winner) return winner;
    throw new ApiError('UPSTREAM_UNAVAILABLE', 'The Case for this Idempotency-Key is not visible yet; retry');
  }
}

async function replay(twenty: TwentyClient, idempotencyKey: string, hash: string): Promise<CaseResult | undefined> {
  const original = await twenty.findCaseByRequestId(idempotencyKey);
  if (!original) return undefined;
  assertSameRequest(original.requestHash, hash);
  return { status: 200, body: { caseId: original.id } };
}

const notResolved = (how: string) => new ApiError('PERSON_NOT_RESOLVED', `No single Person has this ${how}`, 'person');

async function resolvePersonId(twenty: TwentyClient, ref: PersonReference): Promise<string> {
  if (ref.id !== undefined) {
    if (!(await twenty.personExists(ref.id))) throw notResolved('id');
    return ref.id;
  }
  if (ref.externalId !== undefined) {
    const person = await twenty.findPersonByExternalId(ref.externalId);
    if (!person) throw notResolved('externalId');
    return person.id;
  }
  // A phone names a Person only when exactly one has it: never guess between relatives.
  const people = await twenty.findPeopleByPhone(ref.phone!);
  if (people.length !== 1) throw notResolved('phone');
  return people[0]!.id;
}

async function accountIdHeldBy(twenty: TwentyClient, personId: string, accountNo: string): Promise<string> {
  const account = await twenty.findFinancialAccountByNo(accountNo);
  // One answer whether the account is missing or someone else's, so callers cannot probe numbers.
  if (!account || account.holderId !== personId) {
    throw new ApiError('VALIDATION_FAILED', 'accountNo is not a Financial Account of this Person', 'accountNo');
  }
  return account.id;
}
