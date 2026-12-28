import { defineField, FieldType, RelationType } from 'twenty-sdk/define';
import { TEAM_MEMBERSHIP_UNIVERSAL_IDENTIFIER } from '../../objects/team-membership.object';
import { TEAM_UNIVERSAL_IDENTIFIER } from '../../objects/team.object';
import { TEAM_MEMBERSHIP_TEAM_FIELD_UNIVERSAL_IDENTIFIER, TEAM_MEMBERSHIP_TEAM_REVERSE_FIELD_UNIVERSAL_IDENTIFIER } from '../team-membership/team.field';

// A Team's memberships: the reverse side of Team membership's team.
export default defineField({
  universalIdentifier: TEAM_MEMBERSHIP_TEAM_REVERSE_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'memberships',
  label: 'Members',
  icon: 'IconUserPlus',
  relationTargetObjectMetadataUniversalIdentifier: TEAM_MEMBERSHIP_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: TEAM_MEMBERSHIP_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
