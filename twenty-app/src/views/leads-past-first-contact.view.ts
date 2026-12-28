import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewSortDirection, ViewType } from 'twenty-sdk/define';
import firstContactDueAt from '../fields/opportunity/first-contact-due-at.field';
import productType from '../fields/opportunity/product-type.field';
import reassignedOnce from '../fields/opportunity/reassigned-once.field';
import source from '../fields/opportunity/source.field';
import { LEAD_STAGES } from './opportunity-stages';
import { columns, isInPast, isOneOf } from './view-filters';

export const LEADS_PAST_FIRST_CONTACT_VIEW_UNIVERSAL_IDENTIFIER = '6e508635-11e3-4219-8de1-28f281abf5eb';

const opportunity = STD.opportunity.fields;

// Open Leads nobody called in time, longest overdue first (spec 6): for Managers. The missed first
// contact job (spec 5.2) moves each one on within 5 minutes, so a Lead that stays here is stuck.
export default defineView({
  universalIdentifier: LEADS_PAST_FIRST_CONTACT_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Leads past first contact',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: ViewType.TABLE,
  icon: 'IconClockExclamation',
  fields: columns([
    ['7bff71b3-a690-456b-a7e9-89a3e3bd5685', opportunity.name.universalIdentifier],
    ['0c518a94-4c1c-4a5e-b2ca-cbfedaf38b03', firstContactDueAt.config.universalIdentifier],
    ['8f406790-cf2c-4261-8df5-a86aeee13f18', opportunity.owner.universalIdentifier],
    ['2f01cca3-e29c-4f69-9cf9-3e496967f874', opportunity.stage.universalIdentifier],
    ['7d9379dc-a3f7-4866-a9da-c5c1be520931', productType.config.universalIdentifier],
    ['5551f14c-ea45-47d2-907b-f8c1d00e32c2', source.config.universalIdentifier],
    ['4af74f10-fec6-41b1-adb6-2b3e22f33a40', reassignedOnce.config.universalIdentifier],
  ]),
  filters: [
    isOneOf({ universalIdentifier: 'ab20564b-5138-4e58-8964-0f302b9bba3d' }, opportunity.stage.universalIdentifier, LEAD_STAGES),
    isInPast({ universalIdentifier: '20a62be5-e806-41e1-a955-13716502463c' }, firstContactDueAt.config.universalIdentifier),
  ],
  sorts: [{ universalIdentifier: '9fd2071e-31bb-4050-8734-8e731ba59271', fieldMetadataUniversalIdentifier: firstContactDueAt.config.universalIdentifier, direction: ViewSortDirection.ASC }],
});
