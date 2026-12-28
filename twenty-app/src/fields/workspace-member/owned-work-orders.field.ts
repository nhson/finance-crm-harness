import { defineField, FieldType, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { WORK_ORDER_UNIVERSAL_IDENTIFIER } from '../../objects/work-order.object';
import { WORK_ORDER_OWNER_FIELD_UNIVERSAL_IDENTIFIER, OWNED_WORK_ORDERS_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER } from '../work-order/owner.field';

// The Work orders a member owns: the reverse side of Work order's owner.
export default defineField({
  universalIdentifier: OWNED_WORK_ORDERS_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.workspaceMember.universalIdentifier,
  type: FieldType.RELATION,
  name: 'ownedWorkOrders',
  label: 'Owned work orders',
  icon: 'IconTool',
  relationTargetObjectMetadataUniversalIdentifier: WORK_ORDER_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: WORK_ORDER_OWNER_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
