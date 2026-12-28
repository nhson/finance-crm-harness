import { defineField, FieldType, OnDeleteAction, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';

export const CASE_PERSON_FIELD_UNIVERSAL_IDENTIFIER = 'c41614c6-8136-4862-a242-767aaa0df289';
export const CASES_ON_PERSON_FIELD_UNIVERSAL_IDENTIFIER = '782b4661-5a7c-4afa-b6bb-0a8e8e3ef9ca';

// The Person the Case is about. Always set by the facade; a Person with Cases cannot be deleted.
export default defineField({
  universalIdentifier: CASE_PERSON_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'person',
  label: 'Person',
  icon: 'IconUser',
  relationTargetObjectMetadataUniversalIdentifier: STD.person.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: CASES_ON_PERSON_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.RESTRICT, joinColumnName: 'personId' },
});
