import { defineField, FieldType, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER } from '../../objects/financial-account.object';
import {
  FINANCIAL_ACCOUNTS_ON_PERSON_FIELD_UNIVERSAL_IDENTIFIER,
  HOLDER_FIELD_UNIVERSAL_IDENTIFIER,
} from '../financial-account/holder.field';

// A Person's loans and cards: the reverse side of Financial Account's holder.
export default defineField({
  universalIdentifier: FINANCIAL_ACCOUNTS_ON_PERSON_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.person.universalIdentifier,
  type: FieldType.RELATION,
  name: 'financialAccounts',
  label: 'Financial Accounts',
  icon: 'IconBuildingBank',
  relationTargetObjectMetadataUniversalIdentifier: FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: HOLDER_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
