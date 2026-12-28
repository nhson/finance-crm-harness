import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// When the deal first reached this stage (Phase 1b spec 4.2, 5.8; logic/stage-times.ts). Written once.
export const OPPORTUNITY_APPROVED_AT_FIELD_UNIVERSAL_IDENTIFIER = '54168fec-48b1-48bb-bb2a-7c3ac96f993a';

export default defineField({
  universalIdentifier: OPPORTUNITY_APPROVED_AT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'approvedAt',
  label: 'Approved at',
  type: FieldType.DATE_TIME,
  icon: 'IconThumbUp',
  isNullable: true,
});
