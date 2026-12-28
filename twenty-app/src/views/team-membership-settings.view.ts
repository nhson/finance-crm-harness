import { defineView, ViewType } from 'twenty-sdk/define';
import { TEAM_MEMBERSHIP_FIELDS, TEAM_MEMBERSHIP_UNIVERSAL_IDENTIFIER } from '../objects/team-membership.object';
import { TEAM_MEMBERSHIP_TEAM_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/team-membership/team.field';
import { TEAM_MEMBERSHIP_MEMBER_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/team-membership/member.field';
import { columns } from './view-filters';

export const TEAM_MEMBERSHIP_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER = '2be42367-77ac-47da-b097-b6d5807d8843';

// The settings view for managers (spec 6): every team memberships record.
export default defineView({
  universalIdentifier: TEAM_MEMBERSHIP_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Team memberships',
  objectUniversalIdentifier: TEAM_MEMBERSHIP_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconUserPlus',
  fields: columns([
    ['fe513314-7627-4b74-a068-c276c7be7786', TEAM_MEMBERSHIP_FIELDS.name],
    ['daef2812-8f1e-4934-a4d2-482dfc248344', TEAM_MEMBERSHIP_TEAM_FIELD_UNIVERSAL_IDENTIFIER],
    ['face8a6f-e74b-4e20-8c2c-035c46e7ef9b', TEAM_MEMBERSHIP_MEMBER_FIELD_UNIVERSAL_IDENTIFIER],
    ['9f029df2-b2cb-4613-bd01-96016a69cb99', TEAM_MEMBERSHIP_FIELDS.limit],
    ['543830ed-84e3-421a-aa60-2a6d152931c3', TEAM_MEMBERSHIP_FIELDS.available],
    ['8350f03f-3e18-4435-936f-ebfb7a301748', TEAM_MEMBERSHIP_FIELDS.lastAssignedAt],
  ]),
});
