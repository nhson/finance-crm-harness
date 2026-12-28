import { defineField, FieldType, NumberDataType } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';

// How often the Case was reopened (Phase 1b spec 5.5, CS-39).
export const CASE_REOPENED_COUNT_FIELD_UNIVERSAL_IDENTIFIER = '1eabebd6-f82a-4794-8323-8533c45d9468';

export default defineField({
  universalIdentifier: CASE_REOPENED_COUNT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  name: 'reopenedCount',
  label: 'Times reopened',
  type: FieldType.NUMBER,
  icon: 'IconRotate',
  defaultValue: 0,
  universalSettings: { dataType: NumberDataType.INT, decimals: 0 },
});
