import { defineView, ViewType } from 'twenty-sdk/define';
import { TEAM_FIELDS, TEAM_UNIVERSAL_IDENTIFIER } from '../objects/team.object';
import { TEAM_LEAD_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/team/lead.field';
import { columns } from './view-filters';

export const TEAM_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER = 'f1c8f5fd-86c5-4cd4-8270-ee8af42b2b98';

// The settings view for managers (spec 6): every teams record.
export default defineView({
  universalIdentifier: TEAM_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Teams',
  objectUniversalIdentifier: TEAM_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconUsers',
  fields: columns([
    ['761de1a9-fb08-4c87-b4f0-2c33837fd12c', TEAM_FIELDS.name],
    ['1dad1b0a-f249-4b7f-a62b-d5b8702a02ee', TEAM_FIELDS.kind],
    ['43541e7a-80be-442b-9a20-4c2f4b8f0e5e', TEAM_LEAD_FIELD_UNIVERSAL_IDENTIFIER],
  ]),
});
