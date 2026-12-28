import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewSortDirection, ViewType } from 'twenty-sdk/define';
import failedAttempts from '../fields/opportunity/failed-attempts.field';
import firstContactDueAt from '../fields/opportunity/first-contact-due-at.field';
import nextActionAt from '../fields/opportunity/next-action-at.field';
import productType from '../fields/opportunity/product-type.field';
import source from '../fields/opportunity/source.field';
import { LEAD_STAGES } from './opportunity-stages';
import { columns, isMe, isOneOf } from './view-filters';

export const MY_CALL_LIST_VIEW_UNIVERSAL_IDENTIFIER = '6aafc357-7acb-4dfe-9348-0eb536774e4b';

const opportunity = STD.opportunity.fields;

// The officer's open Leads, next call first (spec 5.3, 6): by next action at, soonest first, then
// the oldest Lead first. A callback Lead comes back to the top when its time comes.
export default defineView({
  universalIdentifier: MY_CALL_LIST_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'My call list',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: ViewType.TABLE,
  icon: 'IconPhoneCall',
  fields: columns([
    ['0a9222d9-3c13-46a4-8a75-b6a5daa45e58', opportunity.name.universalIdentifier],
    ['e08c3c24-3076-4c1c-8b84-112f4c2ab47b', nextActionAt.config.universalIdentifier],
    ['ca8ffa32-8774-43be-83f5-e484ddfe0eab', opportunity.stage.universalIdentifier],
    ['4548862c-7b52-444c-880f-168976e99074', opportunity.pointOfContact.universalIdentifier],
    ['92f0bbd7-7081-4006-9310-41a4fc1c4d3e', productType.config.universalIdentifier],
    ['01a00d21-6a24-4b6b-ab1b-b527e4aa138c', source.config.universalIdentifier],
    ['82df0ff3-f36e-44f2-90a3-a1665d3d1250', failedAttempts.config.universalIdentifier],
    ['930b431b-7127-407a-b86b-5bc0fdeb7429', firstContactDueAt.config.universalIdentifier],
  ]),
  filters: [
    isOneOf({ universalIdentifier: '50d3c725-a7a3-4a8b-88cb-336e8f183653' }, opportunity.stage.universalIdentifier, LEAD_STAGES),
    isMe({ universalIdentifier: 'bcf1c212-9e77-4675-9844-2f2fe3574bef' }, opportunity.owner.universalIdentifier),
  ],
  sorts: [
    { universalIdentifier: '8feadc09-6441-4ce9-9f96-f8dddbabc0cb', fieldMetadataUniversalIdentifier: nextActionAt.config.universalIdentifier, direction: ViewSortDirection.ASC },
    { universalIdentifier: '6617d734-b54b-40d9-95ba-aae784233811', fieldMetadataUniversalIdentifier: opportunity.createdAt.universalIdentifier, direction: ViewSortDirection.ASC },
  ],
});
