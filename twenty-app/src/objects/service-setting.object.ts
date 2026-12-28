import { defineObject, FieldType, NumberDataType } from 'twenty-sdk/define';

// The Service setting (Phase 1b spec 4.1): which Teams take Work orders (fields/service-setting/),
// and how long they have.
export const SERVICE_SETTING_UNIVERSAL_IDENTIFIER = '3266a744-7077-4567-ad61-44fbe2d4c890';
export const SERVICE_SETTING_FIELDS = {
  name: 'ca43f83d-0e93-4ac1-8c12-8a01370b741a',
  workOrderHours: 'c347d3ad-5f3c-4301-b8fd-b8dceb0d0529',
  urgentHours: '44b07b75-db9b-461f-9e83-7de18e983d18',
} as const;

export default defineObject({
  universalIdentifier: SERVICE_SETTING_UNIVERSAL_IDENTIFIER,
  nameSingular: 'serviceSetting',
  namePlural: 'serviceSettings',
  labelSingular: 'Service setting',
  labelPlural: 'Service settings',
  description: 'Settings for the service team: who takes Work orders, and how long they have. One record.',
  icon: 'IconAdjustments',
  labelIdentifierFieldMetadataUniversalIdentifier: SERVICE_SETTING_FIELDS.name,
  fields: [
    { universalIdentifier: SERVICE_SETTING_FIELDS.name, name: 'name', label: 'Name', type: FieldType.TEXT, icon: 'IconAbc' },
    { universalIdentifier: SERVICE_SETTING_FIELDS.workOrderHours, name: 'workOrderHours', label: 'Work order hours (working)', type: FieldType.NUMBER, icon: 'IconClock', defaultValue: 8, universalSettings: { dataType: NumberDataType.FLOAT, decimals: 1 } },
    { universalIdentifier: SERVICE_SETTING_FIELDS.urgentHours, name: 'urgentHours', label: 'Urgent hours (day and night)', type: FieldType.NUMBER, icon: 'IconUrgent', defaultValue: 1, universalSettings: { dataType: NumberDataType.FLOAT, decimals: 1 } },
  ],
});
