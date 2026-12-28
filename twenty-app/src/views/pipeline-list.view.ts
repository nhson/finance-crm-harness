import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewSortDirection, ViewType } from 'twenty-sdk/define';
import nextActionAt from '../fields/opportunity/next-action-at.field';
import productType from '../fields/opportunity/product-type.field';
import source from '../fields/opportunity/source.field';
import { columns } from './view-filters';

export const PIPELINE_LIST_VIEW_UNIVERSAL_IDENTIFIER = '1dc10834-d834-4ce2-bbf9-ce94f5e74b1c';

const opportunity = STD.opportunity.fields;

// Every Opportunity as a list (spec 6): staff filter it by owner, product and stage from the
// view bar. Newest first.
export default defineView({
  universalIdentifier: PIPELINE_LIST_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Pipeline list',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: ViewType.TABLE,
  icon: 'IconList',
  fields: columns([
    ['c9995281-a5ac-4ad3-9fcf-81b8be14d209', opportunity.name.universalIdentifier],
    ['0098e98a-a5c5-4f4b-a2fb-088cc095fe8d', opportunity.stage.universalIdentifier],
    ['3ac59b3c-b3f5-4a09-918f-8f261d375baf', productType.config.universalIdentifier],
    ['4a2dd670-73f2-4ace-ab49-1e34cc4c8993', opportunity.amount.universalIdentifier],
    ['d7373e02-febd-424a-a06c-36955b8d0255', opportunity.owner.universalIdentifier],
    ['b0273949-cfcf-4c04-9081-d60b85ecaa13', nextActionAt.config.universalIdentifier],
    ['60067979-f5e5-4d5b-b106-8ce3919b3dad', source.config.universalIdentifier],
    ['bddde5c0-eb12-4a11-b80b-70b05de3b95c', opportunity.createdAt.universalIdentifier],
  ]),
  sorts: [{ universalIdentifier: '58d3dcb5-db0c-4425-bd61-b0860013d6a3', fieldMetadataUniversalIdentifier: opportunity.createdAt.universalIdentifier, direction: ViewSortDirection.DESC }],
});
