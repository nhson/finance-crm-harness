import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// Every required Checklist item received (spec 4.3, 5.6). Kept in step by the App
// (functions/checklist.ts) as items are ticked, unticked, added or removed.
export const CHECKLIST_COMPLETE_FIELD_UNIVERSAL_IDENTIFIER = '72ebde40-c891-4511-832d-c4dea59c82ce';

export default defineField({
  universalIdentifier: CHECKLIST_COMPLETE_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'checklistComplete',
  label: 'Checklist complete',
  type: FieldType.BOOLEAN,
  icon: 'IconChecklist',
  defaultValue: false,
});
