import { defineField, FieldType, OnDeleteAction, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { LEAD_IMPORT_UNIVERSAL_IDENTIFIER } from '../../objects/lead-import.object';

export const OPPORTUNITY_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER = '09fe49a3-bb42-46a3-bfa4-658a7674d9b3';
export const OPPORTUNITIES_ON_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER = 'c1712497-f8be-4012-b472-51023bbe0864';

// The Lead import a Lead came from (Phase 1b spec 4.2). Set by the scheduled run; read-only for staff.
export default defineField({
  universalIdentifier: OPPORTUNITY_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: FieldType.RELATION,
  name: 'leadImport',
  label: 'Lead import',
  icon: 'IconFileImport',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: LEAD_IMPORT_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: OPPORTUNITIES_ON_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'leadImportId' },
});
