// What a Case request may contain (spec 5.4), validated and normalised: a phone becomes +84….
import { z } from 'zod';
import { SourceKey, VnPhone } from './schemas.js';

export const CASE_TYPES = ['ENQUIRY', 'REQUEST', 'CARD_REQUEST', 'COMPLAINT', 'DISPUTE', 'HARDSHIP'] as const;

export const CARD_REQUEST_REASONS = ['LOST', 'STOLEN', 'OTHER'] as const;

/** How the caller names the Person: exactly one of their id, customer ID or phone. */
const PersonReference = z
  .strictObject({ id: z.uuid().optional(), externalId: SourceKey.optional(), phone: VnPhone.optional() })
  .refine((ref) => Object.values(ref).filter((v) => v !== undefined).length === 1, {
    message: 'must give exactly one of id, externalId or phone',
  });

export const CaseRequest = z.strictObject({
  person: PersonReference,
  type: z.enum(CASE_TYPES),
  subject: z.string().trim().min(1).max(200), // trimmed first: only spaces is empty
  description: z.string().max(5000).optional(),
  accountNo: SourceKey.optional(),
  cardRequestReason: z.enum(CARD_REQUEST_REASONS).optional(),
}).refine((request) => !request.cardRequestReason || request.type === 'CARD_REQUEST', {
  message: 'is only for type CARD_REQUEST',
  path: ['cardRequestReason'],
});

export type Case = z.output<typeof CaseRequest>;
export type PersonReference = Case['person'];
export type CaseType = (typeof CASE_TYPES)[number];
export type CardRequestReason = (typeof CARD_REQUEST_REASONS)[number];
