import { defineField, FieldType } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';

// Set by the App when an open Case passes dueAt, and its Team lead is told (spec 4.3, 5.7, CS-34).
export const CASE_OVERDUE_FIELD_UNIVERSAL_IDENTIFIER = 'd561d910-5345-438e-8b70-9ee8e2d85520';

export default defineField({
  universalIdentifier: CASE_OVERDUE_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  name: 'overdue',
  label: 'Overdue',
  type: FieldType.BOOLEAN,
  icon: 'IconAlarm',
  defaultValue: false,
});
