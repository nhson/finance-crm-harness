import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewType } from 'twenty-sdk/define';
import personMatchField from '../../fields/opportunity/person-match.field';
import { columns } from '../view-filters';

export const OPPORTUNITY_CUSTOMER_VIEW_UNIVERSAL_IDENTIFIER = '2fe3211c-e9f6-4d50-8a51-22e93f88ffc2';

// Opportunity page, Deal: who it is for, and how the Person was found (design 3.2).
export default defineView({
  universalIdentifier: OPPORTUNITY_CUSTOMER_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Opportunity: Customer',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: ViewType.FIELDS_WIDGET,
  icon: 'IconUser',
  fields: columns([
    ['83c29419-7f64-415d-a9bb-d6e0ba7b8952', STD.opportunity.fields.pointOfContact.universalIdentifier],
    ['5bac9fbf-8c36-488a-b960-176d9bc8eb88', personMatchField.config.universalIdentifier],
  ]),
});
