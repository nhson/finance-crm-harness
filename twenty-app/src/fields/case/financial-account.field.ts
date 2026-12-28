import { defineField, FieldType, OnDeleteAction, RelationType } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';
import { FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER } from '../../objects/financial-account.object';

export const CASE_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER = '875d0e73-4029-4c7d-ad7b-dcaa8370480e';
export const CASES_ON_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER = 'e3132649-eb45-43f2-a6ce-081c0234eeb3';

// The loan or card the Case concerns, if any; held by the Case's Person.
export default defineField({
  universalIdentifier: CASE_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'financialAccount',
  label: 'Financial Account',
  icon: 'IconBuildingBank',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: CASES_ON_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'financialAccountId' },
});
