import { defineField, FieldType, OnDeleteAction, RelationType } from 'twenty-sdk/define';
import { ROUTING_RULE_UNIVERSAL_IDENTIFIER } from '../../objects/routing-rule.object';
import { TEAM_UNIVERSAL_IDENTIFIER } from '../../objects/team.object';

export const ROUTING_RULE_TEAM_FIELD_UNIVERSAL_IDENTIFIER = '4a015f96-7ab2-4af4-96c4-c62be99baeb3';
export const ROUTING_RULE_TEAM_REVERSE_FIELD_UNIVERSAL_IDENTIFIER = '41a43b07-3bab-4eac-b81c-40a4feaf5d78';

// The Team a matching Lead goes to.
export default defineField({
  universalIdentifier: ROUTING_RULE_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: ROUTING_RULE_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'team',
  label: 'Team',
  icon: 'IconUsers',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: ROUTING_RULE_TEAM_REVERSE_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'teamId' },
});
