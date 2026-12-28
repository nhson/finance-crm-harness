import { defineObject, FieldType } from 'twenty-sdk/define';

// The Working calendar (spec 4.1). Times are text, HH:MM in the time zone: Twenty has no time-of-day field.
export const WORKING_CALENDAR_UNIVERSAL_IDENTIFIER = '6e74ee3a-f60f-4fb3-916d-3dfa0eb85223';
export const WORKING_CALENDAR_FIELDS = {
  name: '29646bdd-834b-4a54-9adb-ad06cb381167',
  timeZone: '408a3904-c35f-40f4-9c2d-54c66ee0ef0e',
  mondayStart: '0ca55347-811b-4976-840e-b3d882399843',
  mondayEnd: '45a7a2ff-744f-4066-a640-5cfd5c5aba75',
  tuesdayStart: '6c8ebb4b-efff-4a5b-82ad-fc34d5937e5a',
  tuesdayEnd: 'd419a207-a053-428e-b38d-6f8593b541e0',
  wednesdayStart: '5598d23f-9a0d-46e8-99af-24837a3a8c6a',
  wednesdayEnd: 'b7ebbe4d-183e-40a6-a759-cda8f528a3ba',
  thursdayStart: '83b087f1-c31e-4fe5-8302-18d9b59a013b',
  thursdayEnd: '1612b987-f228-43b0-86ae-2862e2bfc102',
  fridayStart: 'edd3e021-8c0f-422e-bc29-307b10a6be1e',
  fridayEnd: '37080b43-d9b1-4e09-a188-a725968c4891',
  saturdayStart: '19698f0b-9517-4995-81e1-015c6896d91a',
  saturdayEnd: 'a8ec4e24-2233-418a-8e6b-a44b3f86baf8',
  sundayStart: '307cf17a-d74f-4d97-827f-70e11fbe0261',
  sundayEnd: '065b46a5-e177-46c7-b8d3-b5b4aa77da50',
} as const;

export default defineObject({
  universalIdentifier: WORKING_CALENDAR_UNIVERSAL_IDENTIFIER,
  nameSingular: 'workingCalendar',
  namePlural: 'workingCalendars',
  labelSingular: 'Working calendar',
  labelPlural: 'Working calendars',
  description: 'The working week deadlines count in: a start and end time (HH:MM) for each day, both empty for a closed day. One record.',
  icon: 'IconCalendarTime',
  labelIdentifierFieldMetadataUniversalIdentifier: WORKING_CALENDAR_FIELDS.name,
  fields: [
    { universalIdentifier: WORKING_CALENDAR_FIELDS.name, name: 'name', label: 'Name', type: FieldType.TEXT, icon: 'IconAbc' },
    { universalIdentifier: WORKING_CALENDAR_FIELDS.timeZone, name: 'timeZone', label: 'Time zone', type: FieldType.TEXT, icon: 'IconWorld', defaultValue: "'Asia/Ho_Chi_Minh'" },
    { universalIdentifier: WORKING_CALENDAR_FIELDS.mondayStart, name: 'mondayStart', label: 'Monday start', type: FieldType.TEXT, icon: 'IconClockPlay', isNullable: true },
    { universalIdentifier: WORKING_CALENDAR_FIELDS.mondayEnd, name: 'mondayEnd', label: 'Monday end', type: FieldType.TEXT, icon: 'IconClockStop', isNullable: true },
    { universalIdentifier: WORKING_CALENDAR_FIELDS.tuesdayStart, name: 'tuesdayStart', label: 'Tuesday start', type: FieldType.TEXT, icon: 'IconClockPlay', isNullable: true },
    { universalIdentifier: WORKING_CALENDAR_FIELDS.tuesdayEnd, name: 'tuesdayEnd', label: 'Tuesday end', type: FieldType.TEXT, icon: 'IconClockStop', isNullable: true },
    { universalIdentifier: WORKING_CALENDAR_FIELDS.wednesdayStart, name: 'wednesdayStart', label: 'Wednesday start', type: FieldType.TEXT, icon: 'IconClockPlay', isNullable: true },
    { universalIdentifier: WORKING_CALENDAR_FIELDS.wednesdayEnd, name: 'wednesdayEnd', label: 'Wednesday end', type: FieldType.TEXT, icon: 'IconClockStop', isNullable: true },
    { universalIdentifier: WORKING_CALENDAR_FIELDS.thursdayStart, name: 'thursdayStart', label: 'Thursday start', type: FieldType.TEXT, icon: 'IconClockPlay', isNullable: true },
    { universalIdentifier: WORKING_CALENDAR_FIELDS.thursdayEnd, name: 'thursdayEnd', label: 'Thursday end', type: FieldType.TEXT, icon: 'IconClockStop', isNullable: true },
    { universalIdentifier: WORKING_CALENDAR_FIELDS.fridayStart, name: 'fridayStart', label: 'Friday start', type: FieldType.TEXT, icon: 'IconClockPlay', isNullable: true },
    { universalIdentifier: WORKING_CALENDAR_FIELDS.fridayEnd, name: 'fridayEnd', label: 'Friday end', type: FieldType.TEXT, icon: 'IconClockStop', isNullable: true },
    { universalIdentifier: WORKING_CALENDAR_FIELDS.saturdayStart, name: 'saturdayStart', label: 'Saturday start', type: FieldType.TEXT, icon: 'IconClockPlay', isNullable: true },
    { universalIdentifier: WORKING_CALENDAR_FIELDS.saturdayEnd, name: 'saturdayEnd', label: 'Saturday end', type: FieldType.TEXT, icon: 'IconClockStop', isNullable: true },
    { universalIdentifier: WORKING_CALENDAR_FIELDS.sundayStart, name: 'sundayStart', label: 'Sunday start', type: FieldType.TEXT, icon: 'IconClockPlay', isNullable: true },
    { universalIdentifier: WORKING_CALENDAR_FIELDS.sundayEnd, name: 'sundayEnd', label: 'Sunday end', type: FieldType.TEXT, icon: 'IconClockStop', isNullable: true },
  ],
});
