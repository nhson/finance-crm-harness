import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// Why the Person was flagged, e.g. "phone matches 2 people".
export default defineField({
  universalIdentifier: '1dac46b7-a691-43ca-a3ad-42143af489b5',
  objectUniversalIdentifier: STD.person.universalIdentifier,
  name: 'reviewNote',
  label: 'Review note',
  type: FieldType.TEXT,
});
