import { defineField, FieldType, OnDeleteAction, RelationType } from 'twenty-sdk/define';
import { SERVICE_SETTING_UNIVERSAL_IDENTIFIER } from '../../objects/service-setting.object';
import { TEAM_UNIVERSAL_IDENTIFIER } from '../../objects/team.object';

export const SERVICE_SETTING_CARD_OPERATIONS_TEAM_FIELD_UNIVERSAL_IDENTIFIER = '5f2a9422-1820-420b-862d-f737f4f677f1';
export const CARD_OPERATIONS_SETTINGS_ON_TEAM_FIELD_UNIVERSAL_IDENTIFIER = '487b1239-34de-43c3-96e9-44d6e141e947';

// The Team that takes Block card Work orders (Phase 1b spec 4.1).
export default defineField({
  universalIdentifier: SERVICE_SETTING_CARD_OPERATIONS_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: SERVICE_SETTING_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'cardOperationsTeam',
  label: 'Card operations Team',
  icon: 'IconCreditCard',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: CARD_OPERATIONS_SETTINGS_ON_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'cardOperationsTeamId' },
});
