import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewType } from 'twenty-sdk/define';
import failedAttemptsField from '../../fields/opportunity/failed-attempts.field';
import firstContactDueAtField from '../../fields/opportunity/first-contact-due-at.field';
import nextActionAtField from '../../fields/opportunity/next-action-at.field';
import { columns } from '../view-filters';

export const OPPORTUNITY_NEXT_STEP_VIEW_UNIVERSAL_IDENTIFIER = '82967d4e-b1cd-4402-b0d8-90f521756d6b';

// Opportunity page, Work: what to do next, and by when (design 3.2).
export default defineView({
  universalIdentifier: OPPORTUNITY_NEXT_STEP_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Opportunity: Next step',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: ViewType.FIELDS_WIDGET,
  icon: 'IconArrowRight',
  fields: columns([
    ['65ba93fd-60c8-4300-9699-253b417bcd30', STD.opportunity.fields.stage.universalIdentifier],
    ['814c9ef6-0015-4acb-a9c7-9129b3c25662', nextActionAtField.config.universalIdentifier],
    ['38d2acf0-88e2-48fe-a514-5aba6bee5aa5', firstContactDueAtField.config.universalIdentifier],
    ['3f898eeb-cf06-45f8-99c4-e2e066860fa8', failedAttemptsField.config.universalIdentifier],
    ['cfb40886-43d6-4835-bfaf-e1c6fc7b064c', STD.opportunity.fields.owner.universalIdentifier],
  ]),
});
