import { defineObject, FieldType } from 'twenty-sdk/define';
import { CASE_CAUSE_LABELS, CASE_RESOLUTION_LABELS, CASE_STATUS_LABELS } from '../logic/labels';
import { CASE_TYPE_OPTIONS } from './options';
import { pinned } from './option-ids';

// A customer matter for the service team (spec 4.4). Created by outside systems through the
// facade (POST /v1/cases) or by staff on screen; never creates a Person.
export const CASE_UNIVERSAL_IDENTIFIER = '2bfeb9d6-a27e-43e4-a230-2a20c3859785';
// Field identifiers the saved views refer to.
export const CASE_FIELDS = {
  subject: '54b100ac-ac40-425e-a6a5-a6dbb1674812',
  description: 'be3eb41f-f4ed-442b-903e-be56150e2d84',
  caseType: '2c95ed2d-4e99-42e6-9726-6feef94e6fa4',
  status: '21f9a13c-2ffa-417a-bc08-b9c5f5f8969d',
  resolution: 'ff4c05dd-f663-4d46-bbe5-1a91cac65d2f',
  cause: 'f786b6f4-4fc9-4163-a250-8fc5bd5c11d2',
  openedAt: '9ee6942b-ce3d-4e41-ad77-38fd24bc9bdf',
  closedAt: 'b841dc1d-796b-4ecc-b9e4-4ea24ed10107',
} as const;

// Colours: docs/design/phase-1a-ui.md section 2.3.
const option = <C extends string>(value: string, label: string, position: number, color: C) => ({ value, label, position, color });

export default defineObject({
  universalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  nameSingular: 'case',
  namePlural: 'cases',
  labelSingular: 'Case',
  labelPlural: 'Cases',
  description: 'A customer matter for the service team: an enquiry, request, complaint, dispute or hardship.',
  icon: 'IconLifebuoy',
  labelIdentifierFieldMetadataUniversalIdentifier: CASE_FIELDS.subject,
  fields: [
    { universalIdentifier: CASE_FIELDS.subject, name: 'subject', label: 'Subject', type: FieldType.TEXT, icon: 'IconAbc' },
    { universalIdentifier: CASE_FIELDS.description, name: 'description', label: 'Description', type: FieldType.RICH_TEXT, icon: 'IconFileText' },
    {
      universalIdentifier: CASE_FIELDS.caseType,
      // "type" is a name Twenty reserves.
      name: 'caseType',
      label: 'Type',
      type: FieldType.SELECT,
      icon: 'IconCategory',
      options: pinned(CASE_FIELDS.caseType, CASE_TYPE_OPTIONS),
    },
    {
      universalIdentifier: CASE_FIELDS.status,
      name: 'status',
      label: 'Status',
      type: FieldType.SELECT,
      icon: 'IconProgress',
      defaultValue: "'OPEN'",
      options: pinned(CASE_FIELDS.status, [
        option('OPEN', CASE_STATUS_LABELS.OPEN, 0, 'blue'),
        option('IN_PROGRESS', CASE_STATUS_LABELS.IN_PROGRESS, 1, 'sky'),
        option('WAITING_ON_CUSTOMER', CASE_STATUS_LABELS.WAITING_ON_CUSTOMER, 2, 'yellow'),
        option('WAITING_ON_BACK_OFFICE', CASE_STATUS_LABELS.WAITING_ON_BACK_OFFICE, 3, 'yellow'),
        option('CLOSED', CASE_STATUS_LABELS.CLOSED, 4, 'gray'),
      ]),
    },
    {
      // Placeholder values for the service manager to replace on screen.
      universalIdentifier: CASE_FIELDS.resolution,
      name: 'resolution',
      label: 'Resolution',
      type: FieldType.SELECT,
      icon: 'IconCircleCheck',
      isNullable: true,
      options: pinned(CASE_FIELDS.resolution, [
        option('ANSWERED', CASE_RESOLUTION_LABELS.ANSWERED, 0, 'green'),
        option('FIXED', CASE_RESOLUTION_LABELS.FIXED, 1, 'green'),
        option('REFERRED_TO_BACK_OFFICE', CASE_RESOLUTION_LABELS.REFERRED_TO_BACK_OFFICE, 2, 'yellow'),
        option('NO_ACTION_NEEDED', CASE_RESOLUTION_LABELS.NO_ACTION_NEEDED, 3, 'gray'),
      ]),
    },
    {
      // Placeholder values for the service manager to replace on screen.
      universalIdentifier: CASE_FIELDS.cause,
      name: 'cause',
      label: 'Cause',
      type: FieldType.SELECT,
      icon: 'IconBulb',
      isNullable: true,
      options: pinned(CASE_FIELDS.cause, [
        option('CUSTOMER_QUESTION', CASE_CAUSE_LABELS.CUSTOMER_QUESTION, 0, 'turquoise'),
        option('PROCESS_ERROR', CASE_CAUSE_LABELS.PROCESS_ERROR, 1, 'brown'),
        option('SYSTEM_ERROR', CASE_CAUSE_LABELS.SYSTEM_ERROR, 2, 'plum'),
        option('STAFF_BEHAVIOUR', CASE_CAUSE_LABELS.STAFF_BEHAVIOUR, 3, 'purple'),
        option('OTHER', CASE_CAUSE_LABELS.OTHER, 4, 'gray'),
      ]),
    },
    {
      universalIdentifier: CASE_FIELDS.openedAt,
      name: 'openedAt',
      label: 'Opened at',
      type: FieldType.DATE_TIME,
      icon: 'IconCalendarPlus',
      isNullable: false,
      defaultValue: 'now',
    },
    { universalIdentifier: CASE_FIELDS.closedAt, name: 'closedAt', label: 'Closed at', type: FieldType.DATE_TIME, icon: 'IconCalendarCheck', isNullable: true },
    {
      // The Idempotency-Key that created it. Set only by the facade.
      universalIdentifier: '01df8635-7d25-41c8-8f58-929971991a84',
      name: 'requestId',
      label: 'Request ID',
      type: FieldType.TEXT,
      icon: 'IconKey',
      isUnique: true,
    },
    { universalIdentifier: '93e96cc4-e36f-4897-bb40-e1e3af9bbf4f', name: 'requestHash', label: 'Request hash', type: FieldType.TEXT, icon: 'IconFingerprint' },
  ],
});
