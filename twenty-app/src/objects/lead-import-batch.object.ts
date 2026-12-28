import { defineObject, FieldType, NumberDataType } from 'twenty-sdk/define';

// Up to 500 rows of a Lead import, waiting to be sent (Phase 1b spec 4.1). It holds customers' data,
// so no staff role may read it, and `rows` is emptied once they are sent. The counts are of the rows
// before `nextIndex`: a run that dies is carried on from there, and the rows it had sent since are
// answered again without making a second Lead.
export const LEAD_IMPORT_BATCH_UNIVERSAL_IDENTIFIER = '1ffbe2a0-c5b0-4e00-b985-c0963242a6a3';
export const LEAD_IMPORT_BATCH_FIELDS = {
  name: 'e86ffcb9-49c9-417d-8de5-358cef75a20d',
  sequence: '756dfd45-7211-4971-a5aa-cc38eb2d8846',
  rows: 'aa77ecc3-8015-4397-841f-4cf01df9871b',
  done: '765bebb8-156b-407d-a9aa-d822cca1cce1',
  nextIndex: 'a9c10de7-9ea5-4ba8-843f-49cbe4a40b54',
  createdCount: 'e475f3a0-c76f-4933-bb55-c61820ed38df',
  matchedCount: 'f24d07d1-ae62-4d17-a626-70096668ae61',
  rejectedRows: 'e017d18d-fde7-4aca-ac5b-c4d4b6c00ae5',
} as const;

export default defineObject({
  universalIdentifier: LEAD_IMPORT_BATCH_UNIVERSAL_IDENTIFIER,
  nameSingular: 'leadImportBatch',
  namePlural: 'leadImportBatches',
  labelSingular: 'Lead import batch',
  labelPlural: 'Lead import batches',
  description: 'Rows of a Lead import that are still to be sent. For the App only.',
  icon: 'IconStack2',
  labelIdentifierFieldMetadataUniversalIdentifier: LEAD_IMPORT_BATCH_FIELDS.name,
  fields: [
    { universalIdentifier: LEAD_IMPORT_BATCH_FIELDS.name, name: 'name', label: 'Name', type: FieldType.TEXT },
    { universalIdentifier: LEAD_IMPORT_BATCH_FIELDS.sequence, name: 'sequence', label: 'Order', type: FieldType.NUMBER, defaultValue: 0, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
    { universalIdentifier: LEAD_IMPORT_BATCH_FIELDS.rows, name: 'rows', label: 'Rows', type: FieldType.RAW_JSON, isNullable: true },
    { universalIdentifier: LEAD_IMPORT_BATCH_FIELDS.done, name: 'done', label: 'Done', type: FieldType.BOOLEAN, defaultValue: false },
    { universalIdentifier: LEAD_IMPORT_BATCH_FIELDS.nextIndex, name: 'nextIndex', label: 'Next row', type: FieldType.NUMBER, defaultValue: 0, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
    { universalIdentifier: LEAD_IMPORT_BATCH_FIELDS.createdCount, name: 'createdCount', label: 'Created rows', type: FieldType.NUMBER, defaultValue: 0, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
    { universalIdentifier: LEAD_IMPORT_BATCH_FIELDS.matchedCount, name: 'matchedCount', label: 'Matched rows', type: FieldType.NUMBER, defaultValue: 0, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
    { universalIdentifier: LEAD_IMPORT_BATCH_FIELDS.rejectedRows, name: 'rejectedRows', label: 'Rejected list', type: FieldType.RAW_JSON, isNullable: true },
  ],
});
