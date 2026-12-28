// Field checks shared by the request schemas. A custom message leaves the field name out;
// parseBody puts it in front ("dateOfBirth is not a real date"), and never the value.
import { z } from 'zod';
import { normalisePhone } from './phone.js';

/** A Vietnamese phone in any common form, normalised to E.164 (+84…). */
export const VnPhone = z.string().transform((value, ctx) => {
  const phone = normalisePhone(value);
  if (!phone) ctx.addIssue({ code: 'custom', message: 'is not a valid Vietnamese number' });
  return phone ?? '';
});

/** A 12-digit CCCD. */
export const NationalId = z.string().regex(/^\d{12}$/);

const isRealDate = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

/** A calendar date, YYYY-MM-DD, that exists (no 30 February). */
export const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isRealDate, { message: 'is not a real date' });

/** A key from the source system in a URL path (customer ID, account number). */
export const SourceKey = z.string().min(1).max(64).regex(/^[\x21-\x7e]+$/);
