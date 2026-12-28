import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// Customer ID in the source system (CIF). Set only by the ETL through the facade.
export default defineField({
  universalIdentifier: 'fc898ce0-9b7e-417b-979d-c2c01d7b7554',
  objectUniversalIdentifier: STD.person.universalIdentifier,
  name: 'externalId',
  label: 'External ID',
  type: FieldType.TEXT,
  isUnique: true,
});
