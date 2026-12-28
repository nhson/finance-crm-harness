import { defineField, FieldType } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';

// When the Case last went to waiting on customer, while it still is (Phase 1b spec 5.5, CS-33).
export const CASE_PAUSED_AT_FIELD_UNIVERSAL_IDENTIFIER = '196716b9-5bc7-4e49-9605-54365f2986fe';

export default defineField({
  universalIdentifier: CASE_PAUSED_AT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  name: 'pausedAt',
  label: 'Paused at',
  type: FieldType.DATE_TIME,
  icon: 'IconPlayerPause',
  isNullable: true,
});
