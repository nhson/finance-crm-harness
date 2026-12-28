import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// When the deal first reached this stage (Phase 1b spec 4.2, 5.8; logic/stage-times.ts). Written once.
export const OPPORTUNITY_FUNDED_AT_FIELD_UNIVERSAL_IDENTIFIER = '320efd2e-b1d4-46fb-a0f7-69f7e1a0d11d';

export default defineField({
  universalIdentifier: OPPORTUNITY_FUNDED_AT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'fundedAt',
  label: 'Funded at',
  type: FieldType.DATE_TIME,
  icon: 'IconCash',
  isNullable: true,
});
