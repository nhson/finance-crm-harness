import { defineField, FieldType, OnDeleteAction, RelationType } from 'twenty-sdk/define';
import { CASE_ROUTING_UNIVERSAL_IDENTIFIER } from '../../objects/case-routing.object';
import { TEAM_UNIVERSAL_IDENTIFIER } from '../../objects/team.object';

export const CASE_ROUTING_TEAM_FIELD_UNIVERSAL_IDENTIFIER = 'aef6379a-fc40-483a-8727-a87078389c28';
export const CASE_ROUTING_TEAM_REVERSE_FIELD_UNIVERSAL_IDENTIFIER = '923e71d8-35b1-472c-8bd4-852e5e3cf4b3';

// The Team a matching Case goes to.
export default defineField({
  universalIdentifier: CASE_ROUTING_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CASE_ROUTING_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'team',
  label: 'Team',
  icon: 'IconUsers',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: CASE_ROUTING_TEAM_REVERSE_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'teamId' },
});
