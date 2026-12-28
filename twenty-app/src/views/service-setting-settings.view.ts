import { defineView, ViewType } from 'twenty-sdk/define';
import backOfficeTeamField from '../fields/service-setting/back-office-team.field';
import cardOperationsTeamField from '../fields/service-setting/card-operations-team.field';
import { SERVICE_SETTING_FIELDS, SERVICE_SETTING_UNIVERSAL_IDENTIFIER } from '../objects/service-setting.object';
import { columns } from './view-filters';

export const SERVICE_SETTING_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER = '09b01ed4-f768-4dc9-b4d1-5e5c8a8fd772';

// The settings view for managers (Phase 1b spec 4.1): the Service setting record.
export default defineView({
  universalIdentifier: SERVICE_SETTING_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Service setting',
  objectUniversalIdentifier: SERVICE_SETTING_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconAdjustments',
  fields: columns([
    ['8868b6a0-fb38-4054-b984-e7624253ece7', SERVICE_SETTING_FIELDS.name],
    ['b09a2f26-4bf7-456f-94d2-1179228b32e1', backOfficeTeamField.config.universalIdentifier],
    ['63f9f028-545c-4a27-b45b-0fbfe27c6e49', cardOperationsTeamField.config.universalIdentifier],
    ['cdd57344-68f5-465c-9ce8-00f775334363', SERVICE_SETTING_FIELDS.workOrderHours],
    ['102252c3-a836-40fe-b90c-c95c86401031', SERVICE_SETTING_FIELDS.urgentHours],
  ]),
});
