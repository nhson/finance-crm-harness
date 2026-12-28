import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// CCCD (12 digits). Stored plainly: all data in the MVP is generated.
export default defineField({
  universalIdentifier: 'd20ff15d-0f05-4c61-9c6e-c836459a05fd',
  objectUniversalIdentifier: STD.person.universalIdentifier,
  name: 'nationalId',
  label: 'National ID',
  type: FieldType.TEXT,
  isUnique: true,
});
