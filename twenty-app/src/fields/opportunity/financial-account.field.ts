import { defineField, FieldType, OnDeleteAction, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER } from '../../objects/financial-account.object';

export const OPPORTUNITY_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER = '9495ac98-e5e5-4adc-91a3-2fd7c68c16ce';
export const FUNDED_DEALS_ON_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER = '28863923-e11f-4af3-9ae7-d10b6e1bc24e';

// The loan or card a deal ended in (Phase 1b spec 4.2, 5.7; ADR 0020). Set by the App with the move
// to Funded; read-only for staff. A deal moved back out of Funded keeps it, so the scan does not
// fund it again; a manager may then give the account to another deal.
export default defineField({
  universalIdentifier: OPPORTUNITY_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: FieldType.RELATION,
  name: 'financialAccount',
  label: 'Financial Account',
  icon: 'IconBuildingBank',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: FUNDED_DEALS_ON_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'financialAccountId' },
});
