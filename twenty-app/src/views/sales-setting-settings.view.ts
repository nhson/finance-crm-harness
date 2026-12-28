import { defineView, ViewType } from 'twenty-sdk/define';
import { SALES_SETTING_FIELDS, SALES_SETTING_UNIVERSAL_IDENTIFIER } from '../objects/sales-setting.object';
import { columns } from './view-filters';

export const SALES_SETTING_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER = '7cc859d7-461c-411a-9bb7-e2e4ce36027e';

// The settings view for managers (spec 6): every sales setting record.
export default defineView({
  universalIdentifier: SALES_SETTING_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Sales setting',
  objectUniversalIdentifier: SALES_SETTING_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconAdjustments',
  fields: columns([
    ['0d6080a5-19f0-4cb7-9a4c-a3f98eb22faa', SALES_SETTING_FIELDS.name],
    ['b323cf90-4b90-4932-9763-29df2cf91cbc', SALES_SETTING_FIELDS.failedAttemptLimit],
    ['c6dc1665-55f9-4648-a378-9fd425b6a5f3', SALES_SETTING_FIELDS.freePlaces],
  ]),
});
