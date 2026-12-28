import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewType } from 'twenty-sdk/define';
import { OPPORTUNITY_IN_IMPORT_POOL_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/opportunity/in-import-pool.field';
import productType from '../fields/opportunity/product-type.field';
import { LEAD_STAGES } from './opportunity-stages';
import { columns, isEmpty, isFalse, isOneOf } from './view-filters';

export const UNASSIGNED_LEADS_VIEW_UNIVERSAL_IDENTIFIER = '4f564704-8088-4c42-b557-6bf655db01b8';

const opportunity = STD.opportunity.fields;

// New and Contacted Leads nobody owns yet: the sales queue (spec 4.5). Imported Leads waiting their
// turn have their own view, Import pool.
export default defineView({
  universalIdentifier: UNASSIGNED_LEADS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Unassigned leads',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: ViewType.TABLE,
  icon: 'IconUserQuestion',
  fields: columns([
    ['f5d7d1e1-b2e4-4c20-873b-14736fde9798', opportunity.name.universalIdentifier],
    ['cb39e0f7-cf3e-48a4-a600-6ab7a0ddae1a', opportunity.stage.universalIdentifier],
    ['9c28c52a-b975-448c-a9f2-0a9bcd3b30fd', productType.config.universalIdentifier],
    ['8df188a2-e98a-43ed-a3cf-b624fe8088af', opportunity.amount.universalIdentifier],
    ['7963fe61-73d4-42c6-8ee6-da7f4a8e6a3d', opportunity.owner.universalIdentifier],
    ['2e4c3be2-2691-4dee-822e-c8b1f2a2db6d', opportunity.createdAt.universalIdentifier],
  ]),
  filters: [
    isOneOf({ universalIdentifier: 'e55f0571-157e-424b-948b-cd7d21ecd114' }, opportunity.stage.universalIdentifier, LEAD_STAGES),
    isEmpty({ universalIdentifier: 'c32b9079-769c-4011-a2ea-8dbea43f99f9' }, opportunity.owner.universalIdentifier),
    isFalse({ universalIdentifier: '42a3d63e-a292-4cb8-8631-d263afa89c7c' }, OPPORTUNITY_IN_IMPORT_POOL_FIELD_UNIVERSAL_IDENTIFIER),
  ],
});
