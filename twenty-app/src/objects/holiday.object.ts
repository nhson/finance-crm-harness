import { defineObject, FieldType } from 'twenty-sdk/define';

// A Holiday (spec 4.1).
export const HOLIDAY_UNIVERSAL_IDENTIFIER = '3c28e185-a849-4b5d-8d13-1437c1a1049f';
export const HOLIDAY_FIELDS = {
  name: 'c45d4141-c34b-4185-a058-498b21f42e9b',
  date: '004317a9-faff-459a-86ed-a8736d744dde',
} as const;

export default defineObject({
  universalIdentifier: HOLIDAY_UNIVERSAL_IDENTIFIER,
  nameSingular: 'holiday',
  namePlural: 'holidays',
  labelSingular: 'Holiday',
  labelPlural: 'Holidays',
  description: 'A day deadlines do not count.',
  icon: 'IconBeach',
  labelIdentifierFieldMetadataUniversalIdentifier: HOLIDAY_FIELDS.name,
  fields: [
    { universalIdentifier: HOLIDAY_FIELDS.name, name: 'name', label: 'Name', type: FieldType.TEXT, icon: 'IconAbc' },
    { universalIdentifier: HOLIDAY_FIELDS.date, name: 'date', label: 'Date', type: FieldType.DATE, icon: 'IconCalendar' },
  ],
});
