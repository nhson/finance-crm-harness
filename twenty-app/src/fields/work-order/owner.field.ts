import { defineField, FieldType, OnDeleteAction, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { WORK_ORDER_UNIVERSAL_IDENTIFIER } from '../../objects/work-order.object';

export const WORK_ORDER_OWNER_FIELD_UNIVERSAL_IDENTIFIER = 'f3194e78-3dd4-4d99-ae32-2b93bb57cdf7';
export const OWNED_WORK_ORDERS_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER = '65941a3f-9673-4917-81a9-a432ffa30355';

// Who does the work; empty means nobody in the Team was free.
export default defineField({
  universalIdentifier: WORK_ORDER_OWNER_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: WORK_ORDER_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'owner',
  label: 'Owner',
  icon: 'IconUserCircle',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: STD.workspaceMember.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: OWNED_WORK_ORDERS_ON_WORKSPACE_MEMBER_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'ownerId' },
});
