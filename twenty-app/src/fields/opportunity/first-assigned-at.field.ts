import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// When the Lead first got an owner (Phase 1b spec 4.2, 5.8): time to first contact counts from here,
// and an imported Lead waited in the Import pool until here. Written once.
export const OPPORTUNITY_FIRST_ASSIGNED_AT_FIELD_UNIVERSAL_IDENTIFIER = '8043c4b7-2cfa-4088-bca1-22c78bfb37bb';

export default defineField({
  universalIdentifier: OPPORTUNITY_FIRST_ASSIGNED_AT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'firstAssignedAt',
  label: 'First assigned at',
  type: FieldType.DATE_TIME,
  icon: 'IconUserCheck',
  isNullable: true,
});
