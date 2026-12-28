import { defineField, FieldType } from 'twenty-sdk/define';
import { CARD_REQUEST_REASON_LABELS } from '../../logic/labels';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';
import { pinned } from '../../objects/option-ids';

// Why a card request was made. Lost or Stolen raises an urgent Work order (Phase 1b spec 5.6, CS-40).
export const CASE_CARD_REQUEST_REASON_FIELD_UNIVERSAL_IDENTIFIER = '6faa959a-0fe9-4b91-94f7-7e9123be0dc6';

export default defineField({
  universalIdentifier: CASE_CARD_REQUEST_REASON_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  name: 'cardRequestReason',
  label: 'Card request reason',
  type: FieldType.SELECT,
  icon: 'IconCreditCard',
  isNullable: true,
  options: pinned(CASE_CARD_REQUEST_REASON_FIELD_UNIVERSAL_IDENTIFIER, [
    { value: 'LOST', label: CARD_REQUEST_REASON_LABELS.LOST, position: 0, color: 'red' },
    { value: 'STOLEN', label: CARD_REQUEST_REASON_LABELS.STOLEN, position: 1, color: 'red' },
    { value: 'OTHER', label: CARD_REQUEST_REASON_LABELS.OTHER, position: 2, color: 'gray' },
  ]),
});
