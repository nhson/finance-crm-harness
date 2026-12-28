import { defineObject, FieldType } from 'twenty-sdk/define';
import { PRODUCT_TYPE_OPTIONS } from './options';
import { pinned } from './option-ids';

// A Customer's loan or card as of the last Daily Extract (spec 4.3). Written only by the facade
// for the ETL; no human role except Admin edits it (spec 3, roles in #11).
export const FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER = 'd1714026-5309-49f1-b937-6ed6a34ea344';
// Field identifiers the saved views refer to.
export const FINANCIAL_ACCOUNT_FIELDS = {
  accountNo: 'c342a2b0-0dfa-41c8-bb4b-79ffc9c4d79b',
  productType: 'ac30fd0a-e014-4241-be03-b8e10a6e9542',
  productName: '65b60e2a-5140-45e4-b30a-ebc4ee88c2f9',
  status: 'dc9510b9-73c1-474d-b0e6-f5a62a03db80',
  limitOrPrincipal: '4b12f635-9e75-4da0-b808-b402e8b56577',
  outstandingBalance: '44772169-2e9a-4638-a3ed-53652b32a332',
  nextDueDate: 'b0ba93fb-762f-4917-bb0f-f79f3b8da628',
  daysPastDue: 'c69c3cb9-f4e2-441b-8192-dc225b700ed7',
  lastPaymentDate: '37d57184-b9d3-483f-bf02-267ee7383376',
  lastSyncedAt: 'b2e70510-1232-483c-ab92-e20bd97629f0',
} as const;

// Twenty keeps money as micros with a currency code.
const vndField = (universalIdentifier: string, name: string, label: string, options: { optional?: boolean } = {}) => ({
  universalIdentifier,
  name,
  label,
  type: FieldType.CURRENCY as const,
  icon: 'IconCurrencyDong',
  ...(options.optional ? { isNullable: true as const } : {}),
});

export default defineObject({
  universalIdentifier: FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER,
  nameSingular: 'financialAccount',
  namePlural: 'financialAccounts',
  labelSingular: 'Financial Account',
  labelPlural: 'Financial Accounts',
  description: 'A loan or card held by a Customer, as of the last Daily Extract. Read-only: loaded by the ETL.',
  icon: 'IconBuildingBank',
  labelIdentifierFieldMetadataUniversalIdentifier: FINANCIAL_ACCOUNT_FIELDS.accountNo,
  fields: [
    {
      universalIdentifier: FINANCIAL_ACCOUNT_FIELDS.accountNo,
      name: 'accountNo',
      label: 'Account number',
      type: FieldType.TEXT,
      icon: 'IconHash',
      // Required in the spec, but left nullable here: the SDK wants a default for a required
      // field, and Twenty refuses a default on a unique text field. The facade always sets it.
      isUnique: true,
    },
    {
      universalIdentifier: FINANCIAL_ACCOUNT_FIELDS.productType,
      name: 'productType',
      label: 'Product type',
      type: FieldType.SELECT,
      icon: 'IconCategory',
      options: pinned(FINANCIAL_ACCOUNT_FIELDS.productType, PRODUCT_TYPE_OPTIONS),
    },
    { universalIdentifier: FINANCIAL_ACCOUNT_FIELDS.productName, name: 'productName', label: 'Product name', type: FieldType.TEXT, icon: 'IconTag' },
    {
      universalIdentifier: FINANCIAL_ACCOUNT_FIELDS.status,
      name: 'status',
      label: 'Status',
      type: FieldType.SELECT,
      icon: 'IconProgress',
      options: pinned(FINANCIAL_ACCOUNT_FIELDS.status, [
        { value: 'ACTIVE', label: 'Đang hoạt động', position: 0, color: 'sky' },
        { value: 'CLOSED', label: 'Đã đóng', position: 1, color: 'gray' },
        { value: 'WRITTEN_OFF', label: 'Đã xóa nợ', position: 2, color: 'red' },
      ]),
    },
    vndField(FINANCIAL_ACCOUNT_FIELDS.limitOrPrincipal, 'limitOrPrincipal', 'Limit or principal'),
    vndField(FINANCIAL_ACCOUNT_FIELDS.outstandingBalance, 'outstandingBalance', 'Outstanding balance'),
    { universalIdentifier: FINANCIAL_ACCOUNT_FIELDS.nextDueDate, name: 'nextDueDate', label: 'Next due date', type: FieldType.DATE, icon: 'IconCalendarDue', isNullable: true },
    {
      universalIdentifier: FINANCIAL_ACCOUNT_FIELDS.daysPastDue,
      name: 'daysPastDue',
      label: 'Days past due',
      type: FieldType.NUMBER,
      icon: 'IconAlarm',
      defaultValue: 0,
      isNullable: false,
    },
    { universalIdentifier: FINANCIAL_ACCOUNT_FIELDS.lastPaymentDate, name: 'lastPaymentDate', label: 'Last payment date', type: FieldType.DATE, icon: 'IconCalendarCheck', isNullable: true },
    vndField('c9d067cc-4429-4311-a3f1-47de13a7ecd4', 'lastPaymentAmount', 'Last payment amount', { optional: true }),
    { universalIdentifier: '9b4b53ff-b417-4fcc-8756-258712faab94', name: 'openedDate', label: 'Opened date', type: FieldType.DATE, icon: 'IconCalendarPlus' },
    {
      universalIdentifier: FINANCIAL_ACCOUNT_FIELDS.lastSyncedAt,
      name: 'lastSyncedAt',
      label: 'Last updated',
      description: 'When the ETL last changed a value (CM-08).',
      type: FieldType.DATE_TIME,
      icon: 'IconRefresh',
      isNullable: false,
      defaultValue: 'now',
    },
  ],
});
