import { defineField, FieldType } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';

// Whether the latest closing met the deadline, for the reports (Phase 1b spec 5.5, 5.8). Empty while
// open, or when the Case has no deadline.
export const CASE_CLOSED_IN_TIME_FIELD_UNIVERSAL_IDENTIFIER = '4f27ac6d-925b-4070-b9b7-5472572bd0aa';

export default defineField({
  universalIdentifier: CASE_CLOSED_IN_TIME_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  name: 'closedInTime',
  label: 'Closed in time',
  type: FieldType.BOOLEAN,
  icon: 'IconClockCheck',
  isNullable: true,
});
