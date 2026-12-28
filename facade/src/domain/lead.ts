// What a Lead request may contain (spec 5.4), validated and normalised: the phone becomes +84….
import { z } from 'zod';
import { NationalId, VnPhone } from './schemas.js';
import { LEAD_SOURCES, PRODUCT_TYPES } from './opportunity.js';

export const LeadRequest = z.strictObject({
  fullName: z.string().trim().min(1).max(200),
  phone: VnPhone,
  productType: z.enum(PRODUCT_TYPES),
  source: z.enum(LEAD_SOURCES),
  nationalId: NationalId.optional(),
  email: z.email().max(200).optional(),
  productName: z.string().trim().max(200).optional(),
  amount: z.int().min(0).optional(),
  note: z.string().max(2000).optional(),
});

/** What the CRM's own App code may send as well (caller `crm`, ADR 0016). */
export const CrmLeadRequest = LeadRequest.extend({
  /** The Person staff had open: used as they are, instead of matching. */
  personId: z.uuid().optional(),
  /** The workspace member who gets the Lead, which is then not routed. */
  ownerId: z.uuid().optional(),
  referredById: z.uuid().optional(),
  referralReason: z.string().trim().min(1).max(500).optional(),
  /** An imported Lead: it waits in the Import pool instead of being routed on arrival (ADR 0017). */
  inImportPool: z.literal(true).optional(),
});

export type Lead = z.output<typeof LeadRequest>;
export type CrmLead = z.output<typeof CrmLeadRequest>;
