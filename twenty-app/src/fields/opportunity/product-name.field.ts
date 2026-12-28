import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// The product, e.g. "Vay tiêu dùng tín chấp".
export default defineField({
  universalIdentifier: '52d00cf7-c48f-48dc-b4af-1c2043eec3c3',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'productName',
  label: 'Product name',
  type: FieldType.TEXT,
});
