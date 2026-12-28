import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// The Idempotency-Key that created it. Set only by the facade.
export default defineField({
  universalIdentifier: '39412178-ad62-4d57-85d6-425dd21e8086',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'requestId',
  label: 'Request ID',
  type: FieldType.TEXT,
  isUnique: true,
});
