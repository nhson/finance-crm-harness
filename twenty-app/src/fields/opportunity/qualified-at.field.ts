import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// When the deal first reached this stage (Phase 1b spec 4.2, 5.8; logic/stage-times.ts). Written once.
export const OPPORTUNITY_QUALIFIED_AT_FIELD_UNIVERSAL_IDENTIFIER = 'dd5b807c-1cf6-4aeb-8511-c6638232b42c';

export default defineField({
  universalIdentifier: OPPORTUNITY_QUALIFIED_AT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'qualifiedAt',
  label: 'Qualified at',
  type: FieldType.DATE_TIME,
  icon: 'IconUserStar',
  isNullable: true,
});
