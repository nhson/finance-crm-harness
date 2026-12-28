import { defineObject, FieldType } from 'twenty-sdk/define';
import { OUTCOME_LABELS } from '../logic/labels';
import { pinned } from './option-ids';

// One call (or other attempt) to reach the customer about an Opportunity, with its outcome (spec 4.2,
// 5.3). Recording one applies the outcome's effect (functions/record-outcome.logic-function.ts).
export const CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER = '12b569d1-539a-406c-b436-06714f9f4e05';
export const CONTACT_ATTEMPT_FIELDS = {
  name: '0809ee16-1599-407e-9655-58df8b9435d4',
  outcome: '3235e1d1-3235-49c5-a460-0b31471155f5',
  callbackAt: '4eee17ba-0fc1-4f33-ba1b-75baf54b1a81',
  note: '74e05d7f-38ec-4acc-8f79-78ddf2bd7229',
  attemptedAt: '8d93ecd1-93fb-4287-b9e2-3624093f440f',
} as const;

export const OUTCOMES = ['NO_ANSWER', 'CALL_BACK', 'NOT_INTERESTED', 'QUALIFIED', 'WRONG_NUMBER'] as const;

export default defineObject({
  universalIdentifier: CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER,
  nameSingular: 'contactAttempt',
  namePlural: 'contactAttempts',
  labelSingular: 'Contact attempt',
  labelPlural: 'Contact attempts',
  description: 'One attempt to reach the customer about a deal, and its outcome.',
  icon: 'IconPhoneCall',
  labelIdentifierFieldMetadataUniversalIdentifier: CONTACT_ATTEMPT_FIELDS.name,
  fields: [
    // Filled in when it is recorded, e.g. "No answer · 2027-01-04 09:30": the record's title.
    { universalIdentifier: CONTACT_ATTEMPT_FIELDS.name, name: 'name', label: 'Name', type: FieldType.TEXT, icon: 'IconAbc' },
    {
      universalIdentifier: CONTACT_ATTEMPT_FIELDS.outcome,
      name: 'outcome',
      label: 'Outcome',
      type: FieldType.SELECT,
      icon: 'IconPhoneCheck',
      // Colours: docs/design/phase-1a-ui.md section 2.3.
      options: pinned(CONTACT_ATTEMPT_FIELDS.outcome, [
        { value: 'NO_ANSWER', label: OUTCOME_LABELS.NO_ANSWER, position: 0, color: 'orange' },
        { value: 'CALL_BACK', label: OUTCOME_LABELS.CALL_BACK, position: 1, color: 'yellow' },
        { value: 'NOT_INTERESTED', label: OUTCOME_LABELS.NOT_INTERESTED, position: 2, color: 'red' },
        { value: 'QUALIFIED', label: OUTCOME_LABELS.QUALIFIED, position: 3, color: 'green' },
        { value: 'WRONG_NUMBER', label: OUTCOME_LABELS.WRONG_NUMBER, position: 4, color: 'orange' },
      ]),
    },
    { universalIdentifier: CONTACT_ATTEMPT_FIELDS.callbackAt, name: 'callbackAt', label: 'Call back at', type: FieldType.DATE_TIME, icon: 'IconClockPlay', isNullable: true },
    { universalIdentifier: CONTACT_ATTEMPT_FIELDS.note, name: 'note', label: 'Note', type: FieldType.TEXT, icon: 'IconNotes', isNullable: true },
    {
      universalIdentifier: CONTACT_ATTEMPT_FIELDS.attemptedAt,
      name: 'attemptedAt',
      label: 'Attempted at',
      type: FieldType.DATE_TIME,
      icon: 'IconCalendarTime',
      isNullable: false,
      defaultValue: 'now',
    },
  ],
});
