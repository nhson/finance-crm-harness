import { defineField, FieldType, NumberDataType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// How many Contact attempts ended in No answer or Wrong number (spec 4.3, 5.3). At the Sales setting's
// failed-attempt limit, the Lead closes as Lost, Unreachable.
export default defineField({
  universalIdentifier: '86b8eb5a-bf9e-4cc5-93b5-97e8079812e7',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'failedAttempts',
  label: 'Failed attempts',
  type: FieldType.NUMBER,
  icon: 'IconPhoneOff',
  defaultValue: 0,
  universalSettings: { dataType: NumberDataType.INT, decimals: 0 },
});
