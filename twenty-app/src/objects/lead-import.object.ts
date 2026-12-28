import { defineObject, FieldType, NumberDataType } from 'twenty-sdk/define';
import { pinned } from './option-ids';

// One file of Leads (Phase 1b spec 4.1, 5.3): its progress and what became of its rows. Made by the
// Import leads page, never on screen. `status` is empty until every row is saved.
export const LEAD_IMPORT_UNIVERSAL_IDENTIFIER = '73207050-7605-4db1-9b26-98e768ecb00b';
export const LEAD_IMPORT_FIELDS = {
  status: '252970bb-b919-444a-b243-b792ff1484b6',
  fileName: 'fe1320bc-4ff9-4e5c-bc53-bafbe44ae459',
  rowCount: 'a9326fea-74d0-4989-a027-5e5cd583b154',
  createdCount: '7e4077ca-4d11-4474-b02d-c51288bb0c0e',
  matchedCount: '8231cb3c-c5e2-4117-b5ce-ac30ad9c257d',
  rejectedCount: '2cf8495a-8ae1-41dc-ba8c-5d911632905e',
  rejectedRows: 'ba99951d-ade1-4b7d-a364-286221cb1f69',
  startedAt: 'afcae815-62d8-48b4-a811-4b4db8d42a87',
  finishedAt: 'e90bff63-a222-4e62-8c6a-547a52159b6e',
  requestId: '20ceab49-21d1-4c68-9b12-bc0029db4229',
  claim: '3ef4ed4a-a0f4-45d2-8a89-cf0ee7c6c314',
  claimedUntil: '9920f5c8-b8c4-48e2-a020-03ef67b15fbb',
} as const;

export default defineObject({
  universalIdentifier: LEAD_IMPORT_UNIVERSAL_IDENTIFIER,
  nameSingular: 'leadImport',
  namePlural: 'leadImports',
  labelSingular: 'Lead import',
  labelPlural: 'Lead imports',
  description: 'A file of Leads and what became of its rows.',
  icon: 'IconFileImport',
  labelIdentifierFieldMetadataUniversalIdentifier: LEAD_IMPORT_FIELDS.fileName,
  fields: [
    { universalIdentifier: LEAD_IMPORT_FIELDS.fileName, name: 'fileName', label: 'File name', type: FieldType.TEXT, icon: 'IconFile' },
    { universalIdentifier: LEAD_IMPORT_FIELDS.status, name: 'status', label: 'Status', type: FieldType.SELECT, icon: 'IconProgress', isNullable: true, options: pinned(LEAD_IMPORT_FIELDS.status, [
      { value: 'WAITING', label: 'Đang chờ', position: 0, color: 'gray' },
      { value: 'RUNNING', label: 'Đang chạy', position: 1, color: 'blue' },
      { value: 'DONE', label: 'Xong', position: 2, color: 'green' },
      { value: 'FAILED', label: 'Lỗi', position: 3, color: 'red' },
    ]) },
    { universalIdentifier: LEAD_IMPORT_FIELDS.rowCount, name: 'rowCount', label: 'Rows', type: FieldType.NUMBER, icon: 'IconListNumbers', defaultValue: 0, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
    { universalIdentifier: LEAD_IMPORT_FIELDS.createdCount, name: 'createdCount', label: 'Created rows', type: FieldType.NUMBER, icon: 'IconUserPlus', defaultValue: 0, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
    { universalIdentifier: LEAD_IMPORT_FIELDS.matchedCount, name: 'matchedCount', label: 'Matched rows', type: FieldType.NUMBER, icon: 'IconUsers', defaultValue: 0, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
    { universalIdentifier: LEAD_IMPORT_FIELDS.rejectedCount, name: 'rejectedCount', label: 'Rejected rows', type: FieldType.NUMBER, icon: 'IconUserX', defaultValue: 0, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
    // Row number, code and reason only: never a value from the file.
    { universalIdentifier: LEAD_IMPORT_FIELDS.rejectedRows, name: 'rejectedRows', label: 'Rejected list', type: FieldType.RAW_JSON, icon: 'IconListDetails', isNullable: true },
    { universalIdentifier: LEAD_IMPORT_FIELDS.startedAt, name: 'startedAt', label: 'Started at', type: FieldType.DATE_TIME, icon: 'IconPlayerPlay', isNullable: true },
    { universalIdentifier: LEAD_IMPORT_FIELDS.finishedAt, name: 'finishedAt', label: 'Finished at', type: FieldType.DATE_TIME, icon: 'IconFlag', isNullable: true },
    // One opened form is one import, however often Start is pressed.
    { universalIdentifier: LEAD_IMPORT_FIELDS.requestId, name: 'requestId', label: 'Request ID', type: FieldType.TEXT, icon: 'IconKey', isNullable: true, isUnique: true },
    // The run that is sending this import, and until when it may be presumed alive.
    { universalIdentifier: LEAD_IMPORT_FIELDS.claim, name: 'claim', label: 'Claimed by run', type: FieldType.TEXT, icon: 'IconLock', isNullable: true },
    { universalIdentifier: LEAD_IMPORT_FIELDS.claimedUntil, name: 'claimedUntil', label: 'Claimed until', type: FieldType.DATE_TIME, icon: 'IconLock', isNullable: true },
  ],
});
