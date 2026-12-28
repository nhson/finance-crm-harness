import { defineView, ViewSortDirection, ViewType } from 'twenty-sdk/define';
import agentField from '../../fields/contact-attempt/agent.field';
import { CONTACT_ATTEMPT_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER } from '../../fields/contact-attempt/opportunity.field';
import { CONTACT_ATTEMPT_FIELDS, CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER } from '../../objects/contact-attempt.object';
import { columns, ofOpenRecord } from '../view-filters';

export const OPPORTUNITY_CONTACT_ATTEMPTS_VIEW_UNIVERSAL_IDENTIFIER = '3c8d3e8e-4661-48e2-8ee0-8cc9f6e0a303';

// Opportunity page, Work: every attempt to reach the customer, newest first (design 3.2).
export default defineView({
  universalIdentifier: OPPORTUNITY_CONTACT_ATTEMPTS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Opportunity: Contact attempts',
  objectUniversalIdentifier: CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE_WIDGET,
  icon: 'IconPhoneCall',
  fields: columns([
    ['3ce81df9-28a4-4a1a-8674-4a9cd413b418', CONTACT_ATTEMPT_FIELDS.name],
    ['e10d5861-8e73-4145-8c43-4dc4ea745824', CONTACT_ATTEMPT_FIELDS.outcome],
    ['3620d379-540e-46f3-b536-87f48954df8f', CONTACT_ATTEMPT_FIELDS.attemptedAt],
    ['b255c60c-d1f4-4c4a-914c-7c92869c653b', CONTACT_ATTEMPT_FIELDS.callbackAt],
    ['c3935f9a-7b81-46bb-afe0-2c7fff5b40fb', CONTACT_ATTEMPT_FIELDS.note],
    ['9dfd407b-4f23-4eec-91bf-b2eff2501e80', agentField.config.universalIdentifier],
  ]),
  filters: [ofOpenRecord('6ed54726-a45c-4600-9538-0e3122db007b', CONTACT_ATTEMPT_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER)],
  sorts: [
    { universalIdentifier: '0dd51b95-2b2c-44e3-b5c7-50d5e95928c4', fieldMetadataUniversalIdentifier: CONTACT_ATTEMPT_FIELDS.attemptedAt, direction: ViewSortDirection.DESC },
  ],
});
