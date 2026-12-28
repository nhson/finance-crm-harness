import { defineObject, FieldType, NumberDataType } from 'twenty-sdk/define';
import { PRODUCT_TYPE_OPTIONS } from './options';
import { pinned } from './option-ids';

// A Checklist template row (spec 4.1, 5.6).
export const CHECKLIST_TEMPLATE_UNIVERSAL_IDENTIFIER = '94cb45bd-295b-4627-87df-c94693a94ed4';
export const CHECKLIST_TEMPLATE_FIELDS = {
  document: 'f9731333-6c72-4e24-94e8-9c762302ff73',
  productType: 'c8909ef8-6eaf-4695-a2f4-9deb33f84a2b',
  productName: '70e6ca7d-fabd-42de-a885-26c8ffcd15df',
  required: '46de44ac-e2b1-4f1f-880c-5c949a8e5922',
  sequence: 'b2356f5f-0033-4aab-a02b-b8d1ae3d4545',
} as const;

export default defineObject({
  universalIdentifier: CHECKLIST_TEMPLATE_UNIVERSAL_IDENTIFIER,
  nameSingular: 'checklistTemplate',
  namePlural: 'checklistTemplates',
  labelSingular: 'Checklist template',
  labelPlural: 'Checklist templates',
  description: 'A document a deal needs at Application, for a product type and, if named, one product.',
  icon: 'IconListDetails',
  labelIdentifierFieldMetadataUniversalIdentifier: CHECKLIST_TEMPLATE_FIELDS.document,
  fields: [
    { universalIdentifier: CHECKLIST_TEMPLATE_FIELDS.document, name: 'document', label: 'Document', type: FieldType.TEXT, icon: 'IconFileText' },
    { universalIdentifier: CHECKLIST_TEMPLATE_FIELDS.productType, name: 'productType', label: 'Product type', type: FieldType.SELECT, icon: 'IconCategory', options: pinned(CHECKLIST_TEMPLATE_FIELDS.productType, PRODUCT_TYPE_OPTIONS) },
    { universalIdentifier: CHECKLIST_TEMPLATE_FIELDS.productName, name: 'productName', label: 'Product name', type: FieldType.TEXT, icon: 'IconTag', isNullable: true },
    { universalIdentifier: CHECKLIST_TEMPLATE_FIELDS.required, name: 'required', label: 'Required', type: FieldType.BOOLEAN, icon: 'IconAsterisk', defaultValue: true },
    { universalIdentifier: CHECKLIST_TEMPLATE_FIELDS.sequence, name: 'sequence', label: 'Order', type: FieldType.NUMBER, icon: 'IconSortAscendingNumbers', defaultValue: 0, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
  ],
});
