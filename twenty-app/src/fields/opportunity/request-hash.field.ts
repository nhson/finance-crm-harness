import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// Hash of the normalised request body, to detect a reused Idempotency-Key. Set only by the facade.
export default defineField({
  universalIdentifier: '9eb0b004-4cd7-46a6-a8ea-329c6614bd2c',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'requestHash',
  label: 'Request hash',
  type: FieldType.TEXT,
});
