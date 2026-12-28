import { defineObject, FieldType, NumberDataType } from 'twenty-sdk/define';

// The Sales setting: the failed-attempt limit (Phase 1a spec 4.1, 5.3), and how many places each
// officer keeps free of imported Leads for new ones (Phase 1b spec 4.2, 5.3).
export const SALES_SETTING_UNIVERSAL_IDENTIFIER = '03dbe79b-6cda-4481-bf38-df1fbc43ee35';
export const SALES_SETTING_FIELDS = {
  name: '1a8a6768-4b2d-458c-9c2b-e2f8a1b6a063',
  failedAttemptLimit: '429e123f-8689-475c-9751-ce7384bd610a',
  freePlaces: 'dfdee8d2-0585-4d33-9d81-c031f61a9a8b',
} as const;

export default defineObject({
  universalIdentifier: SALES_SETTING_UNIVERSAL_IDENTIFIER,
  nameSingular: 'salesSetting',
  namePlural: 'salesSettings',
  labelSingular: 'Sales setting',
  labelPlural: 'Sales settings',
  description: 'Settings for the sales team. One record.',
  icon: 'IconAdjustments',
  labelIdentifierFieldMetadataUniversalIdentifier: SALES_SETTING_FIELDS.name,
  fields: [
    { universalIdentifier: SALES_SETTING_FIELDS.name, name: 'name', label: 'Name', type: FieldType.TEXT, icon: 'IconAbc' },
    { universalIdentifier: SALES_SETTING_FIELDS.failedAttemptLimit, name: 'failedAttemptLimit', label: 'Failed-attempt limit', type: FieldType.NUMBER, icon: 'IconPhoneOff', defaultValue: 3, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
    { universalIdentifier: SALES_SETTING_FIELDS.freePlaces, name: 'freePlaces', label: 'Places kept for new leads', type: FieldType.NUMBER, icon: 'IconArmchair', defaultValue: 5, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
  ],
});
