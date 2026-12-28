import { defineField, FieldType, RelationType } from 'twenty-sdk/define';
import { LEAD_IMPORT_BATCH_UNIVERSAL_IDENTIFIER } from '../../objects/lead-import-batch.object';
import { LEAD_IMPORT_UNIVERSAL_IDENTIFIER } from '../../objects/lead-import.object';
import { LEAD_IMPORT_BATCH_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER, BATCHES_ON_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER } from '../lead-import-batch/lead-import.field';

// An import's batches: the reverse side of Lead import batch's leadImport.
export default defineField({
  universalIdentifier: BATCHES_ON_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: LEAD_IMPORT_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'batches',
  label: 'Batches',
  icon: 'IconFileImport',
  relationTargetObjectMetadataUniversalIdentifier: LEAD_IMPORT_BATCH_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: LEAD_IMPORT_BATCH_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
