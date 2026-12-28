// Person matching (spec 5.3, ADR 0005). Pure decisions: the caller looks People up and acts.
// Review notes describe the conflict, never the phone or ID itself.

export type MatchDecision =
  | { kind: 'new' }
  | { kind: 'existing'; personId: string }
  /** Create a new Person flagged for review. Leave the national ID off when someone else holds it. */
  | { kind: 'ambiguous'; reviewNote: string; nationalIdTaken: boolean };

export type PersonMatch = MatchDecision['kind'];

export function decideMatch(hits: {
  /** People with the request's phone, and the national ID each holds. */
  byPhone: { id: string; nationalId: string | null }[];
  /** People with the request's national ID. */
  byNationalId: string[];
  /** The request's national ID, if it has one. */
  nationalId?: string | undefined;
}): MatchDecision {
  const phoneIds = hits.byPhone.map((p) => p.id);
  const distinct = new Set([...phoneIds, ...hits.byNationalId]);
  if (distinct.size === 0) return { kind: 'new' };
  if (distinct.size === 1) {
    // One Person by phone who already holds another national ID: probably someone else sharing
    // the phone (a relative), so don't attach to them.
    const [onlyByPhone] = hits.byPhone;
    if (hits.byNationalId.length === 0 && hits.nationalId && onlyByPhone?.nationalId && onlyByPhone.nationalId !== hits.nationalId) {
      return { kind: 'ambiguous', reviewNote: 'Số điện thoại trùng với khách hàng có số căn cước công dân khác', nationalIdTaken: false };
    }
    return { kind: 'existing', personId: [...distinct][0]! };
  }

  const nationalIdTaken = hits.byNationalId.length > 0;
  const idElsewhere = hits.byNationalId.some((id) => !phoneIds.includes(id));
  let reviewNote: string;
  if (phoneIds.length > 1) {
    reviewNote = `Số điện thoại trùng với ${phoneIds.length} khách hàng${idElsewhere ? '; số căn cước công dân trùng với khách hàng khác' : ''}`;
  } else {
    reviewNote = 'Số điện thoại và số căn cước công dân thuộc về hai khách hàng khác nhau';
  }
  return { kind: 'ambiguous', reviewNote, nationalIdTaken };
}

export type FillableFields = { nationalId?: string; email?: string; dateOfBirth?: string };

const isEmpty = (value: string | null | undefined) => value === undefined || value === null || value === '';

/** The fields to set on an existing Person: only those it lacks and the request has. */
export function fillEmpty(
  person: { nationalId: string | null; email: string | null; dateOfBirth: string | null },
  request: FillableFields,
): FillableFields {
  const patch: FillableFields = {};
  for (const field of ['nationalId', 'email', 'dateOfBirth'] as const) {
    const given = request[field];
    if (isEmpty(person[field]) && !isEmpty(given)) patch[field] = given!;
  }
  return patch;
}
