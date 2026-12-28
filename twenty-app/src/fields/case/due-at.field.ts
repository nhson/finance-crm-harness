import { defineField, FieldType } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';

// The Case deadline (spec 4.3, 5.7, CS-32): the type's Deadline policy, in working hours from
// openedAt. Set by the App when the Case is created.
export const CASE_DUE_AT_FIELD_UNIVERSAL_IDENTIFIER = '050fce0d-9605-426c-915c-7a4b51a0361b';

export default defineField({
  universalIdentifier: CASE_DUE_AT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  name: 'dueAt',
  label: 'Due at',
  type: FieldType.DATE_TIME,
  icon: 'IconCalendarDue',
  isNullable: true,
});
