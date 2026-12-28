import { defineView, ViewType } from 'twenty-sdk/define';
import { HOLIDAY_FIELDS, HOLIDAY_UNIVERSAL_IDENTIFIER } from '../objects/holiday.object';
import { columns } from './view-filters';

export const HOLIDAY_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER = '092c4661-1a2d-4d73-8fe9-f4b98d534312';

// The settings view for managers (spec 6): every holidays record.
export default defineView({
  universalIdentifier: HOLIDAY_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Holidays',
  objectUniversalIdentifier: HOLIDAY_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconBeach',
  fields: columns([
    ['b4a90d7c-8364-471d-849b-52b811f52204', HOLIDAY_FIELDS.name],
    ['3fea40a1-be9a-4682-8cb4-3e85cb63f0ab', HOLIDAY_FIELDS.date],
  ]),
});
