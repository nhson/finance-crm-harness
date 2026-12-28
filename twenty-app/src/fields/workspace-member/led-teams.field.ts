import { defineField, FieldType, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { TEAM_UNIVERSAL_IDENTIFIER } from '../../objects/team.object';

import { TEAM_LEAD_FIELD_UNIVERSAL_IDENTIFIER, TEAM_LEAD_REVERSE_FIELD_UNIVERSAL_IDENTIFIER } from '../team/lead.field';

// The Teams a member leads: the reverse side of Team's lead.
export default defineField({
  universalIdentifier: TEAM_LEAD_REVERSE_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.workspaceMember.universalIdentifier,
  type: FieldType.RELATION,
  name: 'ledTeams',
  label: 'Teams led',
  icon: 'IconUsers',
  relationTargetObjectMetadataUniversalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: TEAM_LEAD_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
