import { defineField, FieldType, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER } from '../../objects/financial-account.object';
import {
  FUNDED_DEALS_ON_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER,
  OPPORTUNITY_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER,
} from '../opportunity/financial-account.field';

// The deal that ended in this account: the reverse side of Opportunity's financialAccount.
export default defineField({
  universalIdentifier: FUNDED_DEALS_ON_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'fundedDeals',
  label: 'Funded deals',
  icon: 'IconTargetArrow',
  relationTargetObjectMetadataUniversalIdentifier: STD.opportunity.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: OPPORTUNITY_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
