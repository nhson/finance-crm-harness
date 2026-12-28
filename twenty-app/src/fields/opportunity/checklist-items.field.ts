import { defineField, FieldType, RelationType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER } from '../../objects/checklist-item.object';
import { CHECKLIST_ITEM_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER, CHECKLIST_ITEMS_ON_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER } from '../checklist-item/opportunity.field';

// An Opportunity's Checklist: the reverse side of Checklist item's opportunity.
export default defineField({
  universalIdentifier: CHECKLIST_ITEMS_ON_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: FieldType.RELATION,
  name: 'checklistItems',
  label: 'Checklist',
  icon: 'IconListCheck',
  relationTargetObjectMetadataUniversalIdentifier: CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER,
  relationTargetFieldMetadataUniversalIdentifier: CHECKLIST_ITEM_OPPORTUNITY_FIELD_UNIVERSAL_IDENTIFIER,
  universalSettings: { relationType: RelationType.ONE_TO_MANY },
});
