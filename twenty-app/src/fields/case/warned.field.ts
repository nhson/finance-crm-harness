import { defineField, FieldType } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';

// Set by the App when the owner was warned at the policy's warn-at percentage (spec 4.3, 5.7, CS-34).
export const CASE_WARNED_FIELD_UNIVERSAL_IDENTIFIER = '3bfe260d-7013-456c-b906-a8408fca2a45';

export default defineField({
  universalIdentifier: CASE_WARNED_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  name: 'warned',
  label: 'Warned',
  type: FieldType.BOOLEAN,
  icon: 'IconAlertTriangle',
  defaultValue: false,
});
