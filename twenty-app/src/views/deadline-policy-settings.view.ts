import { defineView, ViewType } from 'twenty-sdk/define';
import { DEADLINE_POLICY_FIELDS, DEADLINE_POLICY_UNIVERSAL_IDENTIFIER } from '../objects/deadline-policy.object';
import { columns } from './view-filters';

export const DEADLINE_POLICY_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER = '93326aaa-dcbc-4f1b-922b-5465ca06b333';

// The settings view for managers (spec 6): every deadline policies record.
export default defineView({
  universalIdentifier: DEADLINE_POLICY_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Deadline policies',
  objectUniversalIdentifier: DEADLINE_POLICY_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconHourglass',
  fields: columns([
    ['dd7623fc-f944-4285-aeac-8cbee9190daa', DEADLINE_POLICY_FIELDS.name],
    ['1cd74c08-652f-4825-8e18-62c821247324', DEADLINE_POLICY_FIELDS.appliesTo],
    ['ed75bbaf-b082-4967-8144-8616b9771665', DEADLINE_POLICY_FIELDS.source],
    ['caf292f4-0f73-491e-8e21-6b696c8ef939', DEADLINE_POLICY_FIELDS.caseType],
    ['aaf30be3-14cb-4b55-bae5-230ad21501d2', DEADLINE_POLICY_FIELDS.workingHours],
    ['f1c7877b-1139-4a06-b442-d0cb438c998b', DEADLINE_POLICY_FIELDS.warnAtPercent],
  ]),
});
