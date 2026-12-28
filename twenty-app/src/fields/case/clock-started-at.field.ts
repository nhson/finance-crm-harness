import { defineField, FieldType } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';

// When a reopened Case was given its new deadline (Phase 1b spec 5.5). Empty: the clock started at
// openedAt, which stays the day the customer first came.
export const CASE_CLOCK_STARTED_AT_FIELD_UNIVERSAL_IDENTIFIER = '1d33fee8-5f83-41dd-8de5-dd1dc5ec84aa';

export default defineField({
  universalIdentifier: CASE_CLOCK_STARTED_AT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  name: 'clockStartedAt',
  label: 'Clock restarted at',
  type: FieldType.DATE_TIME,
  icon: 'IconRefresh',
  isNullable: true,
});
