import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// When the Lead must have been called by (spec 4.3, 5.1): set when it is assigned, in working hours
// from its source's Deadline policy; cleared by its first Contact attempt.
export default defineField({
  universalIdentifier: '70eab2fc-605e-4c68-b0ab-bdcbf52c8305',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'firstContactDueAt',
  label: 'First contact due at',
  type: FieldType.DATE_TIME,
  icon: 'IconClockExclamation',
  isNullable: true,
});
