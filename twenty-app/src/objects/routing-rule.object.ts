import { defineObject, FieldType, NumberDataType } from 'twenty-sdk/define';
import { LEAD_SOURCE_OPTIONS, PRODUCT_TYPE_OPTIONS, PROVINCE_OPTIONS } from './options';
import { pinned } from './option-ids';

// A Routing rule for Leads (spec 4.1, 5.1).
export const ROUTING_RULE_UNIVERSAL_IDENTIFIER = 'f009b6c3-9b22-4c03-9634-d1ec8e97d39e';
export const ROUTING_RULE_FIELDS = {
  name: '11cde729-aac8-4d00-9ca3-6931e0eef64c',
  priority: 'd5036a93-c44e-4da3-99bf-5798889ee6e1',
  productType: '0bcf1f36-5d04-40ad-806c-7809de969f8c',
  source: 'd8a96f92-0304-47d7-8d75-502426658b6a',
  province: 'dbc53787-d488-4d0b-a204-1b8ff1e223d7',
  active: '81c272a1-f81a-44dc-8ac6-48d90e9f55d0',
} as const;

export default defineObject({
  universalIdentifier: ROUTING_RULE_UNIVERSAL_IDENTIFIER,
  nameSingular: 'routingRule',
  namePlural: 'routingRules',
  labelSingular: 'Routing rule',
  labelPlural: 'Routing rules',
  description: 'Which Team a new Lead goes to. The first active rule by priority that matches wins; an empty condition matches anything.',
  icon: 'IconRoute',
  labelIdentifierFieldMetadataUniversalIdentifier: ROUTING_RULE_FIELDS.name,
  fields: [
    { universalIdentifier: ROUTING_RULE_FIELDS.name, name: 'name', label: 'Name', type: FieldType.TEXT, icon: 'IconAbc' },
    { universalIdentifier: ROUTING_RULE_FIELDS.priority, name: 'priority', label: 'Priority', type: FieldType.NUMBER, icon: 'IconSortAscendingNumbers', defaultValue: 100, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
    { universalIdentifier: ROUTING_RULE_FIELDS.productType, name: 'productType', label: 'Product type', type: FieldType.SELECT, icon: 'IconCategory', isNullable: true, options: pinned(ROUTING_RULE_FIELDS.productType, PRODUCT_TYPE_OPTIONS) },
    { universalIdentifier: ROUTING_RULE_FIELDS.source, name: 'source', label: 'Source', type: FieldType.SELECT, icon: 'IconSourceCode', isNullable: true, options: pinned(ROUTING_RULE_FIELDS.source, LEAD_SOURCE_OPTIONS) },
    { universalIdentifier: ROUTING_RULE_FIELDS.province, name: 'province', label: 'Province', type: FieldType.SELECT, icon: 'IconMap', isNullable: true, options: PROVINCE_OPTIONS },
    { universalIdentifier: ROUTING_RULE_FIELDS.active, name: 'active', label: 'Active', type: FieldType.BOOLEAN, icon: 'IconToggleRight', defaultValue: true },
  ],
});
