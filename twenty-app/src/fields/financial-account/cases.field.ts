import { defineField, FieldType, RelationType } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';
import { FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER } from '../../objects/financial-account.object';
import {
  CASE_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER,
  CASES_ON_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER,
} from '../case/financial-account.field';

// The Cases about a Financial Account: the reverse side of Case's financialAccount.
export default defineField({
  universalIdentifier: CASES_ON_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'cases',
  label: 'Cases',
  icon: 'IconLifebuoy',
  relationTargetObjectMetadataUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: CASE_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
