import { defineField, FieldType, RelationType } from 'twenty-sdk/define';
import { TEAM_UNIVERSAL_IDENTIFIER } from '../../objects/team.object';
import { SERVICE_SETTING_UNIVERSAL_IDENTIFIER } from '../../objects/service-setting.object';
import { SERVICE_SETTING_CARD_OPERATIONS_TEAM_FIELD_UNIVERSAL_IDENTIFIER, CARD_OPERATIONS_SETTINGS_ON_TEAM_FIELD_UNIVERSAL_IDENTIFIER } from '../service-setting/card-operations-team.field';

// The reverse side of Service setting's cardOperationsTeam.
export default defineField({
  universalIdentifier: CARD_OPERATIONS_SETTINGS_ON_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'cardOperationsSettings',
  label: 'Service settings (card operations)',
  icon: 'IconAdjustments',
  relationTargetObjectMetadataUniversalIdentifier: SERVICE_SETTING_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: SERVICE_SETTING_CARD_OPERATIONS_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
