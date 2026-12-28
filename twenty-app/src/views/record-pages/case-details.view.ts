import { defineView, ViewType } from 'twenty-sdk/define';
import financialAccountField from '../../fields/case/financial-account.field';
import { CASE_CARD_REQUEST_REASON_FIELD_UNIVERSAL_IDENTIFIER } from '../../fields/case/card-request-reason.field';
import personField from '../../fields/case/person.field';
import { CASE_FIELDS, CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';
import { columns } from '../view-filters';

export const CASE_DETAILS_VIEW_UNIVERSAL_IDENTIFIER = '90a8aaab-84b1-48a7-8b71-2421919a1eb1';

// Case page, Work: what the Case is about (design 3.3).
export default defineView({
  universalIdentifier: CASE_DETAILS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Case: Details',
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  type: ViewType.FIELDS_WIDGET,
  icon: 'IconLifebuoy',
  fields: columns([
    ['665f099b-e910-421c-940c-2d440072b7ec', CASE_FIELDS.subject],
    ['14bd00e1-cef6-4d96-947d-ce08dd91dc67', CASE_FIELDS.caseType],
    ['bd26097b-c97d-4caf-bcb8-543a311d1e9a', CASE_FIELDS.openedAt],
    ['3b87e770-82e4-417e-893e-ad093fa16f1d', personField.config.universalIdentifier],
    ['c4dd591c-fbfb-4f83-b352-f4a1a3eef23a', financialAccountField.config.universalIdentifier],
    // On every Case: a view cannot show it for card requests only.
    ['a867192b-8539-46ca-81e4-1baf67ddce04', CASE_CARD_REQUEST_REASON_FIELD_UNIVERSAL_IDENTIFIER],
  ]),
});
