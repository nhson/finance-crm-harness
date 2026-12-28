import { defineField, FieldType, OnDeleteAction, RelationType } from 'twenty-sdk/define';
import { LEAD_IMPORT_BATCH_UNIVERSAL_IDENTIFIER } from '../../objects/lead-import-batch.object';
import { LEAD_IMPORT_UNIVERSAL_IDENTIFIER } from '../../objects/lead-import.object';

export const LEAD_IMPORT_BATCH_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER = 'fdf3b8d2-266c-406c-bc21-c205db567989';
export const BATCHES_ON_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER = 'd29d191b-9ff3-4287-9c0f-c441c5101ae0';

// The import a batch belongs to.
export default defineField({
  universalIdentifier: LEAD_IMPORT_BATCH_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: LEAD_IMPORT_BATCH_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'leadImport',
  label: 'Lead import',
  icon: 'IconFileImport',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: LEAD_IMPORT_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: BATCHES_ON_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.CASCADE, joinColumnName: 'leadImportId' },
});
