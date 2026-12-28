import { defineView, ViewType } from 'twenty-sdk/define';
import { CASE_CARD_REQUEST_REASON_FIELD_UNIVERSAL_IDENTIFIER } from '../../fields/case/card-request-reason.field';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';
import { columns } from '../view-filters';

export const CASE_CARD_BLOCK_VIEW_UNIVERSAL_IDENTIFIER = 'e2c14c42-ea8f-45a1-a669-90db74abd9c8';

// Case page, Work: under the warning "Card not confirmed as blocked" (Phase 1b spec 5.6).
export default defineView({
  universalIdentifier: CASE_CARD_BLOCK_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Case: Card block',
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  type: ViewType.FIELDS_WIDGET,
  icon: 'IconAlertTriangle',
  fields: columns([['36bf8383-0ffe-436b-9009-5b1b64222f0e', CASE_CARD_REQUEST_REASON_FIELD_UNIVERSAL_IDENTIFIER]]),
});
