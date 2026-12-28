import { defineField, FieldType, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { TEAM_MEMBERSHIP_UNIVERSAL_IDENTIFIER } from '../../objects/team-membership.object';

import { TEAM_MEMBERSHIP_MEMBER_FIELD_UNIVERSAL_IDENTIFIER, TEAM_MEMBERSHIP_MEMBER_REVERSE_FIELD_UNIVERSAL_IDENTIFIER } from '../team-membership/member.field';

// A member's Team memberships: the reverse side of Team membership's member.
export default defineField({
  universalIdentifier: TEAM_MEMBERSHIP_MEMBER_REVERSE_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.workspaceMember.universalIdentifier,
  type: FieldType.RELATION,
  name: 'teamMemberships',
  label: 'Team memberships',
  icon: 'IconUsers',
  relationTargetObjectMetadataUniversalIdentifier: TEAM_MEMBERSHIP_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: TEAM_MEMBERSHIP_MEMBER_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
