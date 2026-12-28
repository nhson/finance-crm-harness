import { defineField, FieldType, OnDeleteAction, RelationType } from 'twenty-sdk/define';
import { TEAM_MEMBERSHIP_UNIVERSAL_IDENTIFIER } from '../../objects/team-membership.object';
import { TEAM_UNIVERSAL_IDENTIFIER } from '../../objects/team.object';

export const TEAM_MEMBERSHIP_TEAM_FIELD_UNIVERSAL_IDENTIFIER = '44c0e3be-52b6-4258-af2f-c5e815cbbffc';
export const TEAM_MEMBERSHIP_TEAM_REVERSE_FIELD_UNIVERSAL_IDENTIFIER = '4b59fe7e-2bf4-4057-957d-90d5123d8ee1';

// The Team this membership is in.
export default defineField({
  universalIdentifier: TEAM_MEMBERSHIP_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: TEAM_MEMBERSHIP_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'team',
  label: 'Team',
  icon: 'IconUsers',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: TEAM_MEMBERSHIP_TEAM_REVERSE_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'teamId' },
});
