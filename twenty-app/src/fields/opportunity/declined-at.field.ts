import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// When the deal first reached this stage (Phase 1b spec 4.2, 5.8; logic/stage-times.ts). Written once.
export const OPPORTUNITY_DECLINED_AT_FIELD_UNIVERSAL_IDENTIFIER = '963df69d-710f-46c2-a2d8-390e07c61317';

export default defineField({
  universalIdentifier: OPPORTUNITY_DECLINED_AT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'declinedAt',
  label: 'Declined at',
  type: FieldType.DATE_TIME,
  icon: 'IconThumbDown',
  isNullable: true,
});
