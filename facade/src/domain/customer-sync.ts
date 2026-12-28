// The ETL's Person upsert (spec 5.4 PUT /v1/people/{externalId}). Pure decisions; the caller
// looks People up and writes.
import { changedValues } from './changes.js';

/** The Person fields the source system owns (for a Lead's Person, the ones a Lead gives). Undefined means "not sent", which changes nothing. */
export type PersonFields = {
  fullName: string;
  /** E.164, +84… */
  phone: string;
  nationalId?: string | undefined;
  email?: string | undefined;
  dateOfBirth?: string | undefined;
  province?: string | undefined;
};

/** The same fields as stored on a Person, where an empty value is null. */
export type StoredPersonFields = { [K in keyof PersonFields]-?: string | null };

/**
 * The fields to write: every field the source sent whose value differs from the stored one. The
 * source system is the truth, so stored values are overwritten; an empty result means the record
 * is already in step and nothing should be written.
 */
export function changedFields(stored: StoredPersonFields, sent: PersonFields): Partial<PersonFields> {
  return changedValues<PersonFields>(['fullName', 'phone', 'nationalId', 'email', 'dateOfBirth', 'province'], stored, sent);
}

/**
 * A Person found by phone or national ID who already holds a different customer ID is another
 * customer: the match is ambiguous (ADR 0005), never an adoption. Returns the review note.
 */
export function customerIdConflict(matched: { externalId: string | null }, externalId: string): string | undefined {
  if (matched.externalId && matched.externalId !== externalId) return 'Matches a person with a different customer ID';
  return undefined;
}
