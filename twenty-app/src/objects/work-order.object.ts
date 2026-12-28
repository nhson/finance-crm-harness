import { defineObject, FieldType } from 'twenty-sdk/define';
import { WORK_ORDER_STATUS_LABELS, WORK_TYPE_LABELS } from '../logic/labels';
import { pinned } from './option-ids';

// Work a Case needs from the Back office or Card operations Team (Phase 1b spec 4.1, 5.6, ADR 0019).
// Its Case, Team and owner are relations (fields/work-order/).
export const WORK_ORDER_UNIVERSAL_IDENTIFIER = '4a8921c8-3173-47b6-8b9a-e9c7cff22dba';
export const WORK_ORDER_FIELDS = {
  name: 'e6d01c2d-6a0d-4992-9ca2-df53bfa71ee5',
  workType: '547b7a07-7a4b-4a2c-8e2d-77afa25d9bf3',
  urgent: '2def22a8-6eb5-41eb-b658-85c50a7f7842',
  status: 'c18362c6-e555-4d2b-bace-5c45ba5c9af7',
  description: 'ac1e9abf-4399-4de8-8682-5ded66b3131a',
  result: 'ec0d771b-c349-4d11-b89b-8492d6e59abd',
  dueAt: '06e49741-4409-40d9-a8a3-68676d4f3347',
  overdue: 'fc07bede-b135-4dd2-bdcd-b729098b5577',
  finishedAt: '9d47b877-1961-4cb6-a0dc-1588abddc3a4',
  requestKey: 'fb01650e-accf-463e-9400-bbdf500409aa',
} as const;

const option = <C extends string>(value: string, label: string, position: number, color: C) => ({ value, label, position, color });

export default defineObject({
  universalIdentifier: WORK_ORDER_UNIVERSAL_IDENTIFIER,
  nameSingular: 'workOrder',
  namePlural: 'workOrders',
  labelSingular: 'Work order',
  labelPlural: 'Work orders',
  description: 'Work a Case needs from the Back office or Card operations Team, with its own owner and deadline.',
  icon: 'IconTool',
  labelIdentifierFieldMetadataUniversalIdentifier: WORK_ORDER_FIELDS.name,
  fields: [
    { universalIdentifier: WORK_ORDER_FIELDS.name, name: 'name', label: 'Title', type: FieldType.TEXT, icon: 'IconAbc' },
    {
      universalIdentifier: WORK_ORDER_FIELDS.workType,
      name: 'workType',
      label: 'Type',
      type: FieldType.SELECT,
      icon: 'IconCategory',
      defaultValue: "'SYSTEM_CHANGE'",
      options: pinned(WORK_ORDER_FIELDS.workType, [
        option('SYSTEM_CHANGE', WORK_TYPE_LABELS.SYSTEM_CHANGE, 0, 'plum'),
        option('BLOCK_CARD', WORK_TYPE_LABELS.BLOCK_CARD, 1, 'pink'),
      ]),
    },
    // Set by the App for a lost or stolen card: its deadline counts day and night.
    { universalIdentifier: WORK_ORDER_FIELDS.urgent, name: 'urgent', label: 'Urgent', type: FieldType.BOOLEAN, icon: 'IconUrgent', defaultValue: false },
    {
      universalIdentifier: WORK_ORDER_FIELDS.status,
      name: 'status',
      label: 'Status',
      type: FieldType.SELECT,
      icon: 'IconProgress',
      defaultValue: "'OPEN'",
      options: pinned(WORK_ORDER_FIELDS.status, [
        option('OPEN', WORK_ORDER_STATUS_LABELS.OPEN, 0, 'blue'),
        option('IN_PROGRESS', WORK_ORDER_STATUS_LABELS.IN_PROGRESS, 1, 'sky'),
        option('DONE', WORK_ORDER_STATUS_LABELS.DONE, 2, 'green'),
        option('CANCELLED', WORK_ORDER_STATUS_LABELS.CANCELLED, 3, 'gray'),
      ]),
    },
    { universalIdentifier: WORK_ORDER_FIELDS.description, name: 'description', label: 'Description', type: FieldType.TEXT, icon: 'IconFileText' },
    { universalIdentifier: WORK_ORDER_FIELDS.result, name: 'result', label: 'Result', type: FieldType.TEXT, icon: 'IconCircleCheck' },
    { universalIdentifier: WORK_ORDER_FIELDS.dueAt, name: 'dueAt', label: 'Due at', type: FieldType.DATE_TIME, icon: 'IconCalendarDue', isNullable: true },
    { universalIdentifier: WORK_ORDER_FIELDS.overdue, name: 'overdue', label: 'Overdue', type: FieldType.BOOLEAN, icon: 'IconAlarm', defaultValue: false },
    { universalIdentifier: WORK_ORDER_FIELDS.finishedAt, name: 'finishedAt', label: 'Finished at', type: FieldType.DATE_TIME, icon: 'IconCalendarCheck', isNullable: true },
    // Unique: one urgent Work order per Case, and one per opened form however often it is sent.
    { universalIdentifier: WORK_ORDER_FIELDS.requestKey, name: 'requestKey', label: 'Request ID', type: FieldType.TEXT, icon: 'IconKey', isUnique: true },
  ],
});
