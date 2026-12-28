import { defineField, FieldType, NumberDataType } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';

// Working minutes the clock has been paused since it last started (Phase 1b spec 5.5): dueAt has moved
// later by as much. Part minutes are kept, so the deadline and the warning agree.
export const CASE_PAUSED_MINUTES_FIELD_UNIVERSAL_IDENTIFIER = '56c3f3e2-bd76-4737-97bb-b4a8573ffe8f';

export default defineField({
  universalIdentifier: CASE_PAUSED_MINUTES_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  name: 'pausedMinutes',
  label: 'Minutes paused',
  type: FieldType.NUMBER,
  icon: 'IconHourglassEmpty',
  defaultValue: 0,
  universalSettings: { dataType: NumberDataType.FLOAT, decimals: 0 },
});
