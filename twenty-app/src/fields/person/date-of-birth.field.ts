import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// Date of birth.
export default defineField({
  universalIdentifier: '779b6ecd-cd55-4380-8a44-28d6cb4431b1',
  objectUniversalIdentifier: STD.person.universalIdentifier,
  name: 'dateOfBirth',
  label: 'Date of birth',
  type: FieldType.DATE,
});
