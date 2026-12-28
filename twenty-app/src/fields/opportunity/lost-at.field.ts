import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// When the deal first reached this stage (Phase 1b spec 4.2, 5.8; logic/stage-times.ts). Written once.
export const OPPORTUNITY_LOST_AT_FIELD_UNIVERSAL_IDENTIFIER = '68d52637-398a-4638-a438-f012d4ea37e7';

export default defineField({
  universalIdentifier: OPPORTUNITY_LOST_AT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'lostAt',
  label: 'Lost at',
  type: FieldType.DATE_TIME,
  icon: 'IconX',
  isNullable: true,
});
