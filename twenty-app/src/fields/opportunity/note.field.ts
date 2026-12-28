import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// Free text from the form.
export default defineField({
  universalIdentifier: '09f6d0b4-f21e-4b37-a3a9-8739e2a29d20',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'note',
  label: 'Note',
  type: FieldType.TEXT,
});
