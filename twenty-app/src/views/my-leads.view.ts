import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewType } from 'twenty-sdk/define';
import productType from '../fields/opportunity/product-type.field';
import { LEAD_STAGES } from './opportunity-stages';
import { columns, isMe, isOneOf } from './view-filters';

export const MY_LEADS_VIEW_UNIVERSAL_IDENTIFIER = '41d874bf-a928-46c7-8b32-eee43127c4e1';

const opportunity = STD.opportunity.fields;

// New and Contacted Leads the viewer owns (spec 4.5).
export default defineView({
  universalIdentifier: MY_LEADS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'My leads',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: ViewType.TABLE,
  icon: 'IconUserCheck',
  fields: columns([
    ['27cfef3a-1c49-45d4-abb8-b2dfadb9e4b0', opportunity.name.universalIdentifier],
    ['89574173-a98c-4937-81a1-defed0dca0a6', opportunity.stage.universalIdentifier],
    ['13746e2d-e001-40eb-8b1f-7150697bc860', productType.config.universalIdentifier],
    ['07b83318-5bf3-486b-bfaf-1ff29a5639d5', opportunity.amount.universalIdentifier],
    ['19a23986-a6b9-421d-9884-3b26d89d5c3a', opportunity.owner.universalIdentifier],
    ['126b6e6f-ec39-4fad-b98d-b13ef683d268', opportunity.createdAt.universalIdentifier],
  ]),
  filters: [
    isOneOf({ universalIdentifier: 'fc3110c7-965b-47c8-9ed4-bc7f2bb32969' }, opportunity.stage.universalIdentifier, LEAD_STAGES),
    isMe({ universalIdentifier: 'be41d2b5-9a58-4388-ab3c-fba897cf1fd9' }, opportunity.owner.universalIdentifier),
  ],
});
