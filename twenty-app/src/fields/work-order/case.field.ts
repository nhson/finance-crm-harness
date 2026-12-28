import { defineField, FieldType, OnDeleteAction, RelationType } from 'twenty-sdk/define';
import { WORK_ORDER_UNIVERSAL_IDENTIFIER } from '../../objects/work-order.object';
import { CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';

export const WORK_ORDER_CASE_FIELD_UNIVERSAL_IDENTIFIER = '068797a6-8aa1-4447-9341-c234ef661e81';
export const WORK_ORDERS_ON_CASE_FIELD_UNIVERSAL_IDENTIFIER = 'bd9e365e-5a95-4621-9432-c4ee70cec942';

// The Case that needs the work; it keeps its own owner throughout (ADR 0019).
export default defineField({
  universalIdentifier: WORK_ORDER_CASE_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: WORK_ORDER_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'case',
  label: 'Case',
  icon: 'IconLifebuoy',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: WORK_ORDERS_ON_CASE_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.SET_NULL, joinColumnName: 'caseId' },
});
