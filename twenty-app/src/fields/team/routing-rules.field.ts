import { defineField, FieldType, RelationType } from 'twenty-sdk/define';
import { ROUTING_RULE_UNIVERSAL_IDENTIFIER } from '../../objects/routing-rule.object';
import { TEAM_UNIVERSAL_IDENTIFIER } from '../../objects/team.object';
import { ROUTING_RULE_TEAM_FIELD_UNIVERSAL_IDENTIFIER, ROUTING_RULE_TEAM_REVERSE_FIELD_UNIVERSAL_IDENTIFIER } from '../routing-rule/team.field';

// The Routing rules sending Leads to a Team.
export default defineField({
  universalIdentifier: ROUTING_RULE_TEAM_REVERSE_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'routingRules',
  label: 'Routing rules',
  icon: 'IconRoute',
  relationTargetObjectMetadataUniversalIdentifier: ROUTING_RULE_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: ROUTING_RULE_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
