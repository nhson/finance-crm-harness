import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewFilterGroupLogicalOperator, ViewType } from 'twenty-sdk/define';
import productType from '../fields/opportunity/product-type.field';
import lostReason from '../fields/opportunity/lost-reason.field';
import { WORKED_STAGES } from './opportunity-stages';
import { columns, isEmpty, isOneOf } from './view-filters';

export const MISSING_DATA_VIEW_UNIVERSAL_IDENTIFIER = '49fb9fd0-a7b5-46da-8fe6-f2b6ea5d116c';

const opportunity = STD.opportunity.fields;

// Opportunities being worked (Qualified to Funded) without an amount or product type, and Lost
// ones without a reason:
// stands in for on-screen validation, which Twenty cannot do (ADR 0004, spec 4.5).
//   (stage worked AND amount empty) OR (stage worked AND productType empty)
//   OR (stage Lost AND lostReason empty). Twenty allows filter groups two levels deep, so the first
//   condition is written out twice rather than nested.
const ANY = '53771dc9-4762-4a2f-b98c-6840042c2af1';
const NO_AMOUNT = 'bfd3fd47-d080-43fd-b46b-fbb41d463b74';
const NO_PRODUCT = '4c8fbb0e-d77e-4e0e-9bc3-3f3c97df3f1c';
const LOST_NO_REASON = 'd8ad601a-6f9d-4901-8205-e827050041a3';

export default defineView({
  universalIdentifier: MISSING_DATA_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Missing data',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: ViewType.TABLE,
  icon: 'IconAlertTriangle',
  fields: columns([
    ['d1976e21-bb43-4419-bb1b-a35ca8b398e4', opportunity.name.universalIdentifier],
    ['51c105a8-1977-4dc2-a5de-b381db6b7c6a', opportunity.stage.universalIdentifier],
    ['0cb1938a-d0ce-4bb7-a76d-581c4606dcca', productType.config.universalIdentifier],
    ['6b1fab83-768d-4320-9905-dd2461bf4010', opportunity.amount.universalIdentifier],
    ['fe16bd77-d5b1-4fe0-acea-e618255775b6', lostReason.config.universalIdentifier],
    ['870b3a33-1220-4821-a32e-2edff1955cab', opportunity.owner.universalIdentifier],
  ]),
  filterGroups: [
    { universalIdentifier: ANY, logicalOperator: ViewFilterGroupLogicalOperator.OR },
    { universalIdentifier: NO_AMOUNT, logicalOperator: ViewFilterGroupLogicalOperator.AND, parentViewFilterGroupUniversalIdentifier: ANY, positionInViewFilterGroup: 0 },
    { universalIdentifier: NO_PRODUCT, logicalOperator: ViewFilterGroupLogicalOperator.AND, parentViewFilterGroupUniversalIdentifier: ANY, positionInViewFilterGroup: 1 },
    { universalIdentifier: LOST_NO_REASON, logicalOperator: ViewFilterGroupLogicalOperator.AND, parentViewFilterGroupUniversalIdentifier: ANY, positionInViewFilterGroup: 2 },
  ],
  filters: [
    { ...isOneOf({ universalIdentifier: '3d4cc683-1aa0-44d6-854b-27fb104df9f1', viewFilterGroupUniversalIdentifier: NO_AMOUNT }, opportunity.stage.universalIdentifier, WORKED_STAGES), positionInViewFilterGroup: 0 },
    { ...isEmpty({ universalIdentifier: '9e1c85ea-2e51-4f48-b04b-a499cd197cc8', viewFilterGroupUniversalIdentifier: NO_AMOUNT }, opportunity.amount.universalIdentifier, 'amountMicros'), positionInViewFilterGroup: 1 },
    { ...isOneOf({ universalIdentifier: 'a8ce2aa1-37ed-4248-b762-48d82a08cbea', viewFilterGroupUniversalIdentifier: NO_PRODUCT }, opportunity.stage.universalIdentifier, WORKED_STAGES), positionInViewFilterGroup: 0 },
    { ...isEmpty({ universalIdentifier: '1fad604e-df50-40fa-be72-8f67837b6c2d', viewFilterGroupUniversalIdentifier: NO_PRODUCT }, productType.config.universalIdentifier), positionInViewFilterGroup: 1 },
    { ...isOneOf({ universalIdentifier: 'ec426989-ce98-4328-9ffa-4d788679824b', viewFilterGroupUniversalIdentifier: LOST_NO_REASON }, opportunity.stage.universalIdentifier, ['LOST']), positionInViewFilterGroup: 0 },
    { ...isEmpty({ universalIdentifier: '12b2447c-5757-4df5-af8f-5b5a95fd6942', viewFilterGroupUniversalIdentifier: LOST_NO_REASON }, lostReason.config.universalIdentifier), positionInViewFilterGroup: 1 },
  ],
});
