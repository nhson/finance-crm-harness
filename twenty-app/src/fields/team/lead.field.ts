import { defineField, FieldType, OnDeleteAction, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { TEAM_UNIVERSAL_IDENTIFIER } from '../../objects/team.object';

export const TEAM_LEAD_FIELD_UNIVERSAL_IDENTIFIER = '8a32a763-95fc-420f-bd04-3450cd1cae52';
export const TEAM_LEAD_REVERSE_FIELD_UNIVERSAL_IDENTIFIER = 'a039e788-67f3-4b13-9512-b220b9c4504d';

// The Team's lead: a Manager who receives the Team's escalations (spec 3, 5).
export default defineField({
  universalIdentifier: TEAM_LEAD_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'lead',
  label: 'Lead',
  icon: 'IconUserStar',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: STD.workspaceMember.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: TEAM_LEAD_REVERSE_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'leadId' },
});
