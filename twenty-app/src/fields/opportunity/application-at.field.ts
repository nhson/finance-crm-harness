import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// When the deal first reached this stage (Phase 1b spec 4.2, 5.8; logic/stage-times.ts). Written once.
export const OPPORTUNITY_APPLICATION_AT_FIELD_UNIVERSAL_IDENTIFIER = 'ad774a87-7041-4939-808e-006366a04990';

export default defineField({
  universalIdentifier: OPPORTUNITY_APPLICATION_AT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'applicationAt',
  label: 'Application at',
  type: FieldType.DATE_TIME,
  icon: 'IconFileText',
  isNullable: true,
});
