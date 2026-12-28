import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// A manager has been asked which account funds this deal (Phase 1b spec 4.2, 5.7), so the scan does
// not ask again. Cleared by the scan once nothing is left to choose.
export const OPPORTUNITY_FUNDING_REVIEW_ASKED_FIELD_UNIVERSAL_IDENTIFIER = '0281e183-1f00-461c-80bb-a153f86c8886';

export default defineField({
  universalIdentifier: OPPORTUNITY_FUNDING_REVIEW_ASKED_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'fundingReviewAsked',
  label: 'Funding review asked',
  type: FieldType.BOOLEAN,
  icon: 'IconHelp',
  defaultValue: false,
});
