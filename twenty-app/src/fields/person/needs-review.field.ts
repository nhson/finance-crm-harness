import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// Set when a match was ambiguous (ADR 0005).
export default defineField({
  universalIdentifier: 'ab9b90c9-4a82-4c53-af2b-421a7624dbac',
  objectUniversalIdentifier: STD.person.universalIdentifier,
  name: 'needsReview',
  label: 'Needs review',
  type: FieldType.BOOLEAN,
  defaultValue: false,
  isNullable: false,
});
