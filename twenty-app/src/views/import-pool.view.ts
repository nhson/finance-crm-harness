import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewSortDirection, ViewType } from 'twenty-sdk/define';
import { OPPORTUNITY_IN_IMPORT_POOL_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/opportunity/in-import-pool.field';
import { OPPORTUNITY_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/opportunity/lead-import.field';
import productType from '../fields/opportunity/product-type.field';
import source from '../fields/opportunity/source.field';
import { LEAD_STAGES } from './opportunity-stages';
import { columns, isEmpty, isOneOf, isTrue } from './view-filters';

export const IMPORT_POOL_VIEW_UNIVERSAL_IDENTIFIER = 'c0cbe959-dc10-4227-b337-98fa65e79254';

const opportunity = STD.opportunity.fields;

// Imported Leads waiting for an officer with room, the longest waiting first (Phase 1b spec 5.3).
// "Created" shows how long each has waited.
export default defineView({
  universalIdentifier: IMPORT_POOL_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Import pool',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: ViewType.TABLE,
  icon: 'IconInbox',
  fields: columns([
    ['1485a92b-86d1-4fe1-91cd-f43be102c81e', opportunity.name.universalIdentifier],
    ['da534adc-d588-4e74-be84-61eb5260f159', opportunity.createdAt.universalIdentifier],
    ['e4b70ec2-3247-48dd-b1fb-80a909f0d094', productType.config.universalIdentifier],
    ['ed19f80c-a254-4e79-b1f3-cc046f6f234f', source.config.universalIdentifier],
    ['69e7065c-60fd-46db-82bf-1f2fa142f8a4', opportunity.amount.universalIdentifier],
    ['2cfb27bf-ef7f-4b0b-8ab2-0e1015716c5c', OPPORTUNITY_LEAD_IMPORT_FIELD_UNIVERSAL_IDENTIFIER],
  ]),
  filters: [
    isTrue({ universalIdentifier: '864de352-eb5a-4653-88f4-e9ceda3a5a60' }, OPPORTUNITY_IN_IMPORT_POOL_FIELD_UNIVERSAL_IDENTIFIER),
    isEmpty({ universalIdentifier: '1bc9d5c5-5e59-4258-b5cd-3cc8bafd59c2' }, opportunity.owner.universalIdentifier),
    isOneOf({ universalIdentifier: '8140d540-fa1b-4b8c-ac54-6702357654e5' }, opportunity.stage.universalIdentifier, LEAD_STAGES),
  ],
  sorts: [{ universalIdentifier: 'fa068f97-7e31-45f1-ae64-34404d251086', fieldMetadataUniversalIdentifier: opportunity.createdAt.universalIdentifier, direction: ViewSortDirection.ASC }],
});
