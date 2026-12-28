import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// When the deal first reached this stage (Phase 1b spec 4.2, 5.8; logic/stage-times.ts). Written once.
export const OPPORTUNITY_CONTACTED_AT_FIELD_UNIVERSAL_IDENTIFIER = '041e89aa-de91-4a9a-85b9-13230dc8f9c8';

export default defineField({
  universalIdentifier: OPPORTUNITY_CONTACTED_AT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'contactedAt',
  label: 'Contacted at',
  type: FieldType.DATE_TIME,
  icon: 'IconPhone',
  isNullable: true,
});
