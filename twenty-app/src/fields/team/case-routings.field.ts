import { defineField, FieldType, RelationType } from 'twenty-sdk/define';
import { CASE_ROUTING_UNIVERSAL_IDENTIFIER } from '../../objects/case-routing.object';
import { TEAM_UNIVERSAL_IDENTIFIER } from '../../objects/team.object';
import { CASE_ROUTING_TEAM_FIELD_UNIVERSAL_IDENTIFIER, CASE_ROUTING_TEAM_REVERSE_FIELD_UNIVERSAL_IDENTIFIER } from '../case-routing/team.field';

// The Case routing rules sending Cases to a Team.
export default defineField({
  universalIdentifier: CASE_ROUTING_TEAM_REVERSE_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'caseRoutings',
  label: 'Case routing',
  icon: 'IconRoute2',
  relationTargetObjectMetadataUniversalIdentifier: CASE_ROUTING_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: CASE_ROUTING_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
