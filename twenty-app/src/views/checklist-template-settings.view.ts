import { defineView, ViewType } from 'twenty-sdk/define';
import { CHECKLIST_TEMPLATE_FIELDS, CHECKLIST_TEMPLATE_UNIVERSAL_IDENTIFIER } from '../objects/checklist-template.object';
import { columns } from './view-filters';

export const CHECKLIST_TEMPLATE_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER = 'ccc73ff3-54c2-489b-a952-502683ea8f97';

// The settings view for managers (spec 6): every checklist templates record.
export default defineView({
  universalIdentifier: CHECKLIST_TEMPLATE_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Checklist templates',
  objectUniversalIdentifier: CHECKLIST_TEMPLATE_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconListDetails',
  fields: columns([
    ['be41e86a-dc4c-4568-9d82-34c4001ef2f8', CHECKLIST_TEMPLATE_FIELDS.document],
    ['787f17c7-d12b-4115-b5c9-8177e0360088', CHECKLIST_TEMPLATE_FIELDS.productType],
    ['1f16a8ad-c571-4091-8866-ab2e09592170', CHECKLIST_TEMPLATE_FIELDS.productName],
    ['f2a0484f-b84e-4319-846e-18c6f577c7d8', CHECKLIST_TEMPLATE_FIELDS.sequence],
    ['ae58a479-ae97-49a0-ab65-2d478d118a85', CHECKLIST_TEMPLATE_FIELDS.required],
  ]),
});
