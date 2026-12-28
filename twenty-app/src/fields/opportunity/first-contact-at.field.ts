import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// When the first Contact attempt was made, whatever its outcome (Phase 1b spec 4.2, 5.8). Written once.
export const OPPORTUNITY_FIRST_CONTACT_AT_FIELD_UNIVERSAL_IDENTIFIER = '9adcf992-c5f5-4aae-8200-d665fcddc3eb';

export default defineField({
  universalIdentifier: OPPORTUNITY_FIRST_CONTACT_AT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'firstContactAt',
  label: 'First contact at',
  type: FieldType.DATE_TIME,
  icon: 'IconPhoneCheck',
  isNullable: true,
});
