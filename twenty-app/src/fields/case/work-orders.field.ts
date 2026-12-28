import { defineField, FieldType, RelationType } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';
import { WORK_ORDER_UNIVERSAL_IDENTIFIER } from '../../objects/work-order.object';
import { WORK_ORDER_CASE_FIELD_UNIVERSAL_IDENTIFIER, WORK_ORDERS_ON_CASE_FIELD_UNIVERSAL_IDENTIFIER } from '../work-order/case.field';

// A Case's Work orders: the reverse side of Work order's case.
export default defineField({
  universalIdentifier: WORK_ORDERS_ON_CASE_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'workOrders',
  label: 'Work orders',
  icon: 'IconTool',
  relationTargetObjectMetadataUniversalIdentifier: WORK_ORDER_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: WORK_ORDER_CASE_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
