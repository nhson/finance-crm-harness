import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { FIRST_CONTACT_RESULT_LABELS as LABELS } from '../../logic/labels';

// Whether the first Contact attempt met the First-contact deadline (Phase 1b spec 4.2, 5.8). A Lead that
// missed it is Late for good. Empty when it never had a deadline.
export const OPPORTUNITY_FIRST_CONTACT_RESULT_FIELD_UNIVERSAL_IDENTIFIER = '08ebfa42-7ff2-452d-8a6e-390d6da5fc5e';

export default defineField({
  universalIdentifier: OPPORTUNITY_FIRST_CONTACT_RESULT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'firstContactResult',
  label: 'First contact result',
  type: FieldType.SELECT,
  icon: 'IconClockCheck',
  isNullable: true,
  options: [
    { id: '1d9690a7-447f-4c79-b60a-e2c03c0ea813', value: 'WAITING', label: LABELS.WAITING, position: 0, color: 'gray' },
    { id: '288089d1-a94a-4a59-8d98-8cd08581e501', value: 'IN_TIME', label: LABELS.IN_TIME, position: 1, color: 'green' },
    { id: 'e5240e61-6f6d-4536-aba3-8355c7190c8e', value: 'LATE', label: LABELS.LATE, position: 2, color: 'red' },
  ],
});
