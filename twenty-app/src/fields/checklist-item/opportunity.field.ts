import { defineField, FieldType, OnDeleteAction, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER } from '../../objects/checklist-item.object';

export const CHECKLIST_ITEM_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER = 'e7c99e54-b711-45e6-a05c-7508303333a5';
export const CHECKLIST_ITEMS_ON_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER = 'de3c4375-83d6-4603-beb3-8082397834c1';

// The deal the document is for.
export default defineField({
  universalIdentifier: CHECKLIST_ITEM_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER,
  type: FieldType.RELATION,
  name: 'opportunity',
  label: 'Opportunity',
  icon: 'IconTargetArrow',
  isNullable: true,
  relationTargetObjectMetadataUniversalIdentifier: STD.opportunity.universalIdentifier,
  relationTargetFieldMetadataUniversalIdentifier: CHECKLIST_ITEMS_ON_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.MANY_TO_ONE, onDelete: OnDeleteAction.CASCADE, joinColumnName: 'opportunityId' },
});
