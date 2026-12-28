// The placeholder settings of spec 4.1: what the workflows read until the managers enter the real
// values on screen (spec section 10 lists who confirms each). Pure data; `make apply` creates them
// in a workspace where that settings object is still empty (lib/settings.mjs), so a manager's
// edits are never overwritten.

export const LEAD_SOURCES = ['WEB_FORM', 'HOTLINE', 'REFERRAL', 'PARTNER', 'WALK_IN'];
export const CASE_TYPES = ['ENQUIRY', 'REQUEST', 'CARD_REQUEST', 'COMPLAINT', 'DISPUTE', 'HARDSHIP'];

const LEAD_HOURS = { WEB_FORM: 2, HOTLINE: 1, REFERRAL: 4, PARTNER: 4, WALK_IN: 8 };
const CASE_HOURS = { ENQUIRY: 8, REQUEST: 16, CARD_REQUEST: 16, COMPLAINT: 24, DISPUTE: 40, HARDSHIP: 40 };
const label = (value) => value.charAt(0) + value.slice(1).toLowerCase().replaceAll('_', ' ');

const WEEKDAY = { start: '08:00', end: '17:30' };
const week = Object.fromEntries(
  ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].flatMap((day, i) =>
    i < 5 ? [[`${day}Start`, WEEKDAY.start], [`${day}End`, WEEKDAY.end]] : [[`${day}Start`, null], [`${day}End`, null]],
  ),
);

// Vietnam's public holidays for 2027, weekdays only (a weekend is closed anyway). The lunar dates
// (Tết, Hùng Kings) and the extra days the government adds each year are placeholders to confirm.
const HOLIDAYS_2027 = [
  ['2027-01-01', "New Year's Day"],
  ['2027-02-05', 'Tết (placeholder)'],
  ['2027-02-08', 'Tết (placeholder)'],
  ['2027-02-09', 'Tết (placeholder)'],
  ['2027-02-10', 'Tết (placeholder)'],
  ['2027-02-11', 'Tết (placeholder)'],
  ['2027-04-16', 'Hùng Kings Commemoration (placeholder)'],
  ['2027-04-30', 'Reunification Day'],
  ['2027-05-03', 'Labour Day (observed)'],
  ['2027-09-02', 'National Day'],
  ['2027-09-03', 'National Day holiday'],
];

const CHECKLISTS = {
  LOAN: ['Căn cước công dân', 'Chứng minh thu nhập', 'Chứng minh địa chỉ', 'Đơn đăng ký đã ký'],
  CARD: ['Căn cước công dân', 'Chứng minh thu nhập', 'Đơn đăng ký đã ký'],
};

// Each object's records, in the order they are created. `team`, and any key ending
// in `Team`, names a Team created before it.
export const PLACEHOLDER_SETTINGS = [
  {
    object: 'team',
    records: [
      { name: 'Loans', kind: 'SALES' },
      { name: 'Cards', kind: 'SALES' },
      { name: 'Service', kind: 'SERVICE' },
      { name: 'Back office', kind: 'BACK_OFFICE' },
      { name: 'Card operations', kind: 'CARD_OPERATIONS' },
    ],
  },
  {
    object: 'routingRule',
    records: [
      { name: 'Loans', priority: 1, productType: 'LOAN', team: 'Loans', active: true },
      { name: 'Cards', priority: 2, productType: 'CARD', team: 'Cards', active: true },
    ],
  },
  { object: 'caseRouting', records: [{ name: 'All cases', priority: 1, caseType: null, team: 'Service', active: true }] },
  {
    object: 'deadlinePolicy',
    records: [
      ...LEAD_SOURCES.map((source) => ({ name: `Lead: ${label(source)}`, appliesTo: 'LEAD_SOURCE', source, workingHours: LEAD_HOURS[source] })),
      ...CASE_TYPES.map((caseType) => ({
        name: `Case: ${label(caseType)}`,
        appliesTo: 'CASE_TYPE',
        caseType,
        workingHours: CASE_HOURS[caseType],
        warnAtPercent: 80,
      })),
    ],
  },
  { object: 'workingCalendar', records: [{ name: 'Working week', timeZone: 'Asia/Ho_Chi_Minh', ...week }] },
  { object: 'holiday', records: HOLIDAYS_2027.map(([date, name]) => ({ date, name })) },
  {
    object: 'checklistTemplate',
    records: Object.entries(CHECKLISTS).flatMap(([productType, documents]) =>
      documents.map((document, sequence) => ({ document, productType, productName: null, required: true, sequence })),
    ),
  },
  { object: 'salesSetting', records: [{ name: 'Sales', failedAttemptLimit: 3, freePlaces: 5 }] },
  {
    object: 'serviceSetting',
    records: [{ name: 'Service', backOfficeTeam: 'Back office', cardOperationsTeam: 'Card operations', workOrderHours: 8, urgentHours: 1 }],
  },
];
