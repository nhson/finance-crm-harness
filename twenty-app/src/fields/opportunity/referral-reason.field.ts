import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

export const OPPORTUNITY_REFERRAL_REASON_FIELD_UNIVERSAL_IDENTIFIER = '14d72331-f8a1-47c1-b024-da3161994a2d';

// Why the customer was referred (Phase 1b spec 5.4), in the referrer's words. Read-only for staff.
export default defineField({
  universalIdentifier: OPPORTUNITY_REFERRAL_REASON_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'referralReason',
  label: 'Referral reason',
  type: FieldType.TEXT,
});
