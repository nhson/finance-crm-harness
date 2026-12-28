import { defineField, FieldType, OnDeleteAction, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';

export const CASE_OWNER_FIELD_UNIVERSAL_IDENTIFIER = '582df42e-8475-4133-ba5a-511fe31a7977';
export const OWNED_CASES_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER = '041464be-e31a-451d-a4f9-efd1ec02d1bd';

// The agent working the Case; empty means unassigned (the queue).
export default defineField({
  universalIdentifier: CASE_OWNER_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'owner',
  label: 'Owner',
  icon: 'IconUserCircle',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: STD.workspaceMember.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: OWNED_CASES_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'ownerId' },
});
