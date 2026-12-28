import { defineField, FieldType, OnDeleteAction, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { TEAM_MEMBERSHIP_UNIVERSAL_IDENTIFIER } from '../../objects/team-membership.object';

export const TEAM_MEMBERSHIP_MEMBER_FIELD_UNIVERSAL_IDENTIFIER = 'cc4b39df-b037-42fe-ab0c-080396238609';
export const TEAM_MEMBERSHIP_MEMBER_REVERSE_FIELD_UNIVERSAL_IDENTIFIER = '5c9cbcf5-2d2c-4209-9a06-15a4e976e79d';

// Who the membership is for.
export default defineField({
  universalIdentifier: TEAM_MEMBERSHIP_MEMBER_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: TEAM_MEMBERSHIP_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'member',
  label: 'Member',
  icon: 'IconUserCircle',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: STD.workspaceMember.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: TEAM_MEMBERSHIP_MEMBER_REVERSE_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'memberId' },
});
