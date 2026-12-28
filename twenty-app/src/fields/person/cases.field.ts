import { defineField, FieldType, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';
import { CASE_PERSON_FIELD_UNIVERSAL_IDENTIFIER, CASES_ON_PERSON_FIELD_UNIVERSAL_IDENTIFIER } from '../case/person.field';

// A Person's Cases: the reverse side of Case's person.
export default defineField({
  universalIdentifier: CASES_ON_PERSON_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.person.universalIdentifier,
  type: FieldType.RELATION,
  name: 'cases',
  label: 'Cases',
  icon: 'IconLifebuoy',
  relationTargetObjectMetadataUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: CASE_PERSON_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
