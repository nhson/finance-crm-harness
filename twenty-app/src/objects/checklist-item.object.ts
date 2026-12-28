import { defineObject, FieldType, NumberDataType } from 'twenty-sdk/define';

// One document a deal needs, copied from a Checklist template row when the deal reaches Application
// (spec 4.2, 5.6). The officer ticks `received`; functions/checklist.ts keeps the deal's
// checklistComplete in step.
export const CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER = 'e38cefb3-c03c-4650-bd5c-b3e2fffb11b3';
export const CHECKLIST_ITEM_FIELDS = {
  document: '7fa80168-98c0-47bd-be18-59f035635e5f',
  required: '348d353e-a849-4004-93d3-e1ee1d7b01a2',
  received: '0a78c399-887b-439f-b3f9-d3588de5e876',
  sequence: 'cd523d47-0c3e-41e9-b4e6-b1694cc1744e',
} as const;

export default defineObject({
  universalIdentifier: CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER,
  nameSingular: 'checklistItem',
  namePlural: 'checklistItems',
  labelSingular: 'Checklist item',
  labelPlural: 'Checklist items',
  description: 'A document a deal needs, ticked when it is received.',
  icon: 'IconListCheck',
  labelIdentifierFieldMetadataUniversalIdentifier: CHECKLIST_ITEM_FIELDS.document,
  fields: [
    { universalIdentifier: CHECKLIST_ITEM_FIELDS.document, name: 'document', label: 'Document', type: FieldType.TEXT, icon: 'IconFileText' },
    { universalIdentifier: CHECKLIST_ITEM_FIELDS.required, name: 'required', label: 'Required', type: FieldType.BOOLEAN, icon: 'IconAsterisk', defaultValue: true },
    { universalIdentifier: CHECKLIST_ITEM_FIELDS.received, name: 'received', label: 'Received', type: FieldType.BOOLEAN, icon: 'IconCircleCheck', defaultValue: false },
    // "position" is Twenty's own field on every object, so the order is "sequence", as on the template.
    { universalIdentifier: CHECKLIST_ITEM_FIELDS.sequence, name: 'sequence', label: 'Order', type: FieldType.NUMBER, icon: 'IconSortAscendingNumbers', defaultValue: 0, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
  ],
});
