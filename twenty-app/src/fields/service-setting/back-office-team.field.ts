import { defineField, FieldType, OnDeleteAction, RelationType } from 'twenty-sdk/define';
import { SERVICE_SETTING_UNIVERSAL_IDENTIFIER } from '../../objects/service-setting.object';
import { TEAM_UNIVERSAL_IDENTIFIER } from '../../objects/team.object';

export const SERVICE_SETTING_BACK_OFFICE_TEAM_FIELD_UNIVERSAL_IDENTIFIER = 'b8894a19-17fb-4ef4-b2b7-f6bf5d23a3bd';
export const BACK_OFFICE_SETTINGS_ON_TEAM_FIELD_UNIVERSAL_IDENTIFIER = 'fc2d60f6-177f-42b1-b2c6-d45122dac776';

// The Team that takes System change Work orders (Phase 1b spec 4.1).
export default defineField({
  universalIdentifier: SERVICE_SETTING_BACK_OFFICE_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: SERVICE_SETTING_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'backOfficeTeam',
  label: 'Back office Team',
  icon: 'IconBuildingBank',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: BACK_OFFICE_SETTINGS_ON_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'backOfficeTeamId' },
});
