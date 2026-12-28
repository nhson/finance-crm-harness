import { defineField, FieldType, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';
import { CASE_OWNER_FIELD_UNIVERSAL_IDENTIFIER, OWNED_CASES_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER } from '../case/owner.field';

// The Cases a member owns: the reverse side of Case's owner.
export default defineField({
  universalIdentifier: OWNED_CASES_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.workspaceMember.universalIdentifier,
  type: FieldType.RELATION,
  name: 'ownedCases',
  label: 'Owned cases',
  icon: 'IconLifebuoy',
  relationTargetObjectMetadataUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: CASE_OWNER_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
