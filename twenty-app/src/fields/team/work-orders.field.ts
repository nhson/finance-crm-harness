import { defineField, FieldType, RelationType } from 'twenty-sdk/define';
import { TEAM_UNIVERSAL_IDENTIFIER } from '../../objects/team.object';
import { WORK_ORDER_UNIVERSAL_IDENTIFIER } from '../../objects/work-order.object';
import { WORK_ORDER_TEAM_FIELD_UNIVERSAL_IDENTIFIER, WORK_ORDERS_ON_TEAM_FIELD_UNIVERSAL_IDENTIFIER } from '../work-order/team.field';

// A Team's Work orders: the reverse side of Work order's team.
export default defineField({
  universalIdentifier: WORK_ORDERS_ON_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'workOrders',
  label: 'Work orders',
  icon: 'IconTool',
  relationTargetObjectMetadataUniversalIdentifier: WORK_ORDER_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: WORK_ORDER_TEAM_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
