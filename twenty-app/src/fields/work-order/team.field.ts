import { defineField, FieldType, OnDeleteAction, RelationType } from 'twenty-sdk/define';
import { WORK_ORDER_UNIVERSAL_IDENTIFIER } from '../../objects/work-order.object';
import { TEAM_UNIVERSAL_IDENTIFIER } from '../../objects/team.object';

export const WORK_ORDER_TEAM_FIELD_UNIVERSAL_IDENTIFIER = 'cc118b0e-9987-4a09-80d1-bd7dfb05fc64';
export const WORK_ORDERS_ON_TEAM_FIELD_UNIVERSAL_IDENTIFIER = 'cc01bc3e-e53a-42a6-8b06-668a7bf6675d';

// The Team doing the work, from the Service setting.
export default defineField({
  universalIdentifier: WORK_ORDER_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: WORK_ORDER_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'team',
  label: 'Team',
  icon: 'IconUsers',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: WORK_ORDERS_ON_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'teamId' },
});
