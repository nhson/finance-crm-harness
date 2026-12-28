import { defineObject, FieldType, NumberDataType } from 'twenty-sdk/define';
import { CASE_TYPE_OPTIONS } from './options';
import { pinned } from './option-ids';

// A Case routing rule (spec 4.1, 5.7).
export const CASE_ROUTING_UNIVERSAL_IDENTIFIER = '09832096-9650-4a36-a88f-2f036d1f1059';
export const CASE_ROUTING_FIELDS = {
  name: '888e7cd8-1707-47ee-a619-54f659e090b8',
  priority: '923ea0ae-bf5a-4c3a-b327-b42e0f614d36',
  caseType: '55608488-ce6e-4164-be78-7ec9a060f4c5',
  active: 'c62d926e-4a90-4813-9168-ad32be1e7ac2',
} as const;

export default defineObject({
  universalIdentifier: CASE_ROUTING_UNIVERSAL_IDENTIFIER,
  nameSingular: 'caseRouting',
  namePlural: 'caseRoutings',
  labelSingular: 'Case routing',
  labelPlural: 'Case routing',
  description: 'Which Team a new Case goes to. The first active rule by priority that matches its type wins; an empty type matches any.',
  icon: 'IconRoute2',
  labelIdentifierFieldMetadataUniversalIdentifier: CASE_ROUTING_FIELDS.name,
  fields: [
    { universalIdentifier: CASE_ROUTING_FIELDS.name, name: 'name', label: 'Name', type: FieldType.TEXT, icon: 'IconAbc' },
    { universalIdentifier: CASE_ROUTING_FIELDS.priority, name: 'priority', label: 'Priority', type: FieldType.NUMBER, icon: 'IconSortAscendingNumbers', defaultValue: 100, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
    { universalIdentifier: CASE_ROUTING_FIELDS.caseType, name: 'caseType', label: 'Case type', type: FieldType.SELECT, icon: 'IconCategory', isNullable: true, options: pinned(CASE_ROUTING_FIELDS.caseType, CASE_TYPE_OPTIONS) },
    { universalIdentifier: CASE_ROUTING_FIELDS.active, name: 'active', label: 'Active', type: FieldType.BOOLEAN, icon: 'IconToggleRight', defaultValue: true },
  ],
});
