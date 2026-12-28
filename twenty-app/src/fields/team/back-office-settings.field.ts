import { defineField, FieldType, RelationType } from 'twenty-sdk/define';
import { TEAM_UNIVERSAL_IDENTIFIER } from '../../objects/team.object';
import { SERVICE_SETTING_UNIVERSAL_IDENTIFIER } from '../../objects/service-setting.object';
import { SERVICE_SETTING_BACK_OFFICE_TEAM_FIELD_UNIVERSAL_IDENTIFIER, BACK_OFFICE_SETTINGS_ON_TEAM_FIELD_UNIVERSAL_IDENTIFIER } from '../service-setting/back-office-team.field';

// The reverse side of Service setting's backOfficeTeam.
export default defineField({
  universalIdentifier: BACK_OFFICE_SETTINGS_ON_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'backOfficeSettings',
  label: 'Service settings (back office)',
  icon: 'IconAdjustments',
  relationTargetObjectMetadataUniversalIdentifier: SERVICE_SETTING_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: SERVICE_SETTING_BACK_OFFICE_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
