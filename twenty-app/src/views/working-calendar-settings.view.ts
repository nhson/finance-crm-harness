import { defineView, ViewType } from 'twenty-sdk/define';
import { WORKING_CALENDAR_FIELDS, WORKING_CALENDAR_UNIVERSAL_IDENTIFIER } from '../objects/working-calendar.object';
import { columns } from './view-filters';

export const WORKING_CALENDAR_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER = 'ad8d2b6e-89d9-4d7b-a829-b7c38419e174';

// The settings view for managers (spec 6): every working calendar record.
export default defineView({
  universalIdentifier: WORKING_CALENDAR_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Working calendar',
  objectUniversalIdentifier: WORKING_CALENDAR_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconCalendarTime',
  fields: columns([
    ['4d729576-c9d9-4645-b6de-2fc70d3a4136', WORKING_CALENDAR_FIELDS.name],
    ['a8c4e1e3-c05a-49ae-938a-5cf9891974d0', WORKING_CALENDAR_FIELDS.timeZone],
    ['acdb8a6f-28dd-4663-878a-e3d400cde99d', WORKING_CALENDAR_FIELDS.mondayStart],
    ['e120897b-b8be-4ffd-b9f9-2149d8e1ff8e', WORKING_CALENDAR_FIELDS.mondayEnd],
    ['cf4f83d6-0be5-4f3f-9990-e90faa80a623', WORKING_CALENDAR_FIELDS.tuesdayStart],
    ['ac8530bc-da8e-4ad7-bc29-087a97df33b7', WORKING_CALENDAR_FIELDS.tuesdayEnd],
    ['a273937d-0b63-45d5-8b5f-bb0a8fc4dac7', WORKING_CALENDAR_FIELDS.wednesdayStart],
    ['c4571fe4-69e6-41ee-96de-ac0784d7b6c9', WORKING_CALENDAR_FIELDS.wednesdayEnd],
    ['886f676a-6f8b-4cc1-b1f5-679ea35956bb', WORKING_CALENDAR_FIELDS.thursdayStart],
    ['bac5db24-41d0-4b20-8650-52562b51335b', WORKING_CALENDAR_FIELDS.thursdayEnd],
    ['41fda3aa-03dc-44cb-9952-21d432ffe731', WORKING_CALENDAR_FIELDS.fridayStart],
    ['07cb9e96-1e7e-4866-912e-6fe8e2a310fc', WORKING_CALENDAR_FIELDS.fridayEnd],
    ['cc8a61e6-159e-4362-9ec6-ce75ac0b73d0', WORKING_CALENDAR_FIELDS.saturdayStart],
    ['9968f546-8bdc-418a-8b36-e057b91f0940', WORKING_CALENDAR_FIELDS.saturdayEnd],
    ['4cb51822-0743-479d-a86e-246e4f9cbb57', WORKING_CALENDAR_FIELDS.sundayStart],
    ['b29ca1fe-571c-42df-976e-0c050e2d193e', WORKING_CALENDAR_FIELDS.sundayEnd],
  ]),
});
