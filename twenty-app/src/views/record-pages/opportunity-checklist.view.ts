import { defineView, ViewSortDirection, ViewType } from 'twenty-sdk/define';
import { CHECKLIST_ITEM_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER } from '../../fields/checklist-item/opportunity.field';
import { CHECKLIST_ITEM_FIELDS, CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER } from '../../objects/checklist-item.object';
import { columns, ofOpenRecord } from '../view-filters';

export const OPPORTUNITY_CHECKLIST_VIEW_UNIVERSAL_IDENTIFIER = '7042b31c-1c7d-47de-a9db-d59036cdc69f';

// Opportunity page, Work: the documents the deal needs, in the template's order (design 3.2).
export default defineView({
  universalIdentifier: OPPORTUNITY_CHECKLIST_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Opportunity: Checklist',
  objectUniversalIdentifier: CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE_WIDGET,
  icon: 'IconListCheck',
  fields: columns([
    ['9e26d8c8-8af2-4827-b5d1-9e632738f375', CHECKLIST_ITEM_FIELDS.document],
    ['4ebbb17c-7ee2-408a-a3fb-3328d9e06227', CHECKLIST_ITEM_FIELDS.received],
    ['a6e9405f-15a7-470f-8bb3-4301e10d0003', CHECKLIST_ITEM_FIELDS.required],
  ]),
  filters: [ofOpenRecord('6e866aa0-67df-4a26-9493-3f2641bdbab7', CHECKLIST_ITEM_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER)],
  sorts: [
    { universalIdentifier: 'a06354cf-af04-458c-93f5-3c6f3a6ca2bb', fieldMetadataUniversalIdentifier: CHECKLIST_ITEM_FIELDS.sequence, direction: ViewSortDirection.ASC },
  ],
});
