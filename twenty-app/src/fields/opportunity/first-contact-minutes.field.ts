import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// Working minutes from the first assignment to the first Contact attempt (Phase 1b spec 4.2, 5.8).
export const OPPORTUNITY_FIRST_CONTACT_MINUTES_FIELD_UNIVERSAL_IDENTIFIER = 'e3afd335-96d3-4bfc-8c34-2032b5847145';

export default defineField({
  universalIdentifier: OPPORTUNITY_FIRST_CONTACT_MINUTES_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'firstContactMinutes',
  label: 'First contact minutes',
  type: FieldType.NUMBER,
  icon: 'IconHourglass',
  isNullable: true,
});
