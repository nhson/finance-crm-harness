import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// An imported Lead waiting for an officer with room (Phase 1b spec 4.2, 5.3; ADR 0017). Set when the
// Lead is created, so routing on arrival leaves it alone; cleared when the pool hands it out.
export const OPPORTUNITY_IN_IMPORT_POOL_FIELD_UNIVERSAL_IDENTIFIER = '7ab5d686-73aa-4548-b65e-97bb515d4ca0';

export default defineField({
  universalIdentifier: OPPORTUNITY_IN_IMPORT_POOL_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'inImportPool',
  label: 'In import pool',
  type: FieldType.BOOLEAN,
  icon: 'IconInbox',
  defaultValue: false,
});
