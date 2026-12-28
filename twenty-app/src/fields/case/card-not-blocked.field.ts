import { defineField, FieldType } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';

// Set by the App when a card is reported lost or stolen, until its urgent Work order is Done. The
// CRM cannot block a card, and the Case page says so while this is set (Phase 1b spec 5.6, ADR 0019).
export const CASE_CARD_NOT_BLOCKED_FIELD_UNIVERSAL_IDENTIFIER = '9d3e2518-855e-414b-8573-3f31829465e0';

export default defineField({
  universalIdentifier: CASE_CARD_NOT_BLOCKED_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  name: 'cardNotBlocked',
  label: 'Card not confirmed as blocked',
  type: FieldType.BOOLEAN,
  icon: 'IconAlertTriangle',
  defaultValue: false,
});
