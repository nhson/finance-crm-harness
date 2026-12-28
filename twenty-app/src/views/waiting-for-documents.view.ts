import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewSortDirection, ViewType } from 'twenty-sdk/define';
import { OPPORTUNITY_APPLICATION_AT_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/opportunity/application-at.field';
import { CHECKLIST_COMPLETE_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/opportunity/checklist-complete.field';
import productType from '../fields/opportunity/product-type.field';
import { columns, isFalse, isOneOf } from './view-filters';

export const WAITING_FOR_DOCUMENTS_VIEW_UNIVERSAL_IDENTIFIER = '373f4dcd-9e23-4ee4-83c5-7dd53298cabf';

const opportunity = STD.opportunity.fields;

// Deals at Application whose Checklist is not complete, the longest there first (Phase 1b spec 5.8, SA-72).
export default defineView({
  universalIdentifier: WAITING_FOR_DOCUMENTS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Waiting for documents',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: ViewType.TABLE,
  icon: 'IconFileTime',
  fields: columns([
    ['88e6684c-73bd-4e30-98ce-3f50a9bc7032', opportunity.name.universalIdentifier],
    ['bfceedcc-7fa7-415d-b187-1fd0dd0fc9f3', OPPORTUNITY_APPLICATION_AT_FIELD_UNIVERSAL_IDENTIFIER],
    ['c12150e1-f1b1-4972-a35d-9b6846cc2139', opportunity.owner.universalIdentifier],
    ['3a9145f4-5bfd-4873-bfbb-2708b5b9fcb0', productType.config.universalIdentifier],
    ['0367b201-6a4c-419f-91f4-2600592d14e6', opportunity.amount.universalIdentifier],
  ]),
  filters: [
    isOneOf({ universalIdentifier: '0da4e435-0224-469b-bd85-5eae66cf7ba0' }, opportunity.stage.universalIdentifier, ['APPLICATION']),
    isFalse({ universalIdentifier: '16190a19-4951-45fa-ba37-9a0643b3f3be' }, CHECKLIST_COMPLETE_FIELD_UNIVERSAL_IDENTIFIER),
  ],
  sorts: [{ universalIdentifier: 'd7fdcb8b-ef44-44d6-bf10-f6239f769f2a', fieldMetadataUniversalIdentifier: OPPORTUNITY_APPLICATION_AT_FIELD_UNIVERSAL_IDENTIFIER, direction: ViewSortDirection.ASC }],
});
