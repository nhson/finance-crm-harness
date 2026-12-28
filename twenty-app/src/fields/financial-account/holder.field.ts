import { defineField, FieldType, OnDeleteAction, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER } from '../../objects/financial-account.object';

export const HOLDER_FIELD_UNIVERSAL_IDENTIFIER = '03ad8357-7b8a-48e3-8d48-8b032ab62133';
export const FINANCIAL_ACCOUNTS_ON_PERSON_FIELD_UNIVERSAL_IDENTIFIER = 'ed79f914-7d25-4316-8fac-503e6e710c9d';

// The Customer who holds the account. Always set by the facade; a Person with accounts cannot be
// deleted out from under them.
export default defineField({
  universalIdentifier: HOLDER_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'holder',
  label: 'Holder',
  icon: 'IconUser',
  relationTargetObjectMetadataUniversalIdentifier: STD.person.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: FINANCIAL_ACCOUNTS_ON_PERSON_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: {
    relationType: RelationType.MANY_TO_ONE,
    onDelete: OnDeleteAction.RESTRICT,
    joinColumnName: 'holderId',
  },
});
