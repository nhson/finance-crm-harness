import { defineView, ViewType } from 'twenty-sdk/define';
import { ROUTING_RULE_FIELDS, ROUTING_RULE_UNIVERSAL_IDENTIFIER } from '../objects/routing-rule.object';
import { ROUTING_RULE_TEAM_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/routing-rule/team.field';
import { columns } from './view-filters';

export const ROUTING_RULE_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER = 'a9a074ca-c96b-4ee6-adc7-2eabf2046b69';

// The settings view for managers (spec 6): every routing rules record.
export default defineView({
  universalIdentifier: ROUTING_RULE_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Routing rules',
  objectUniversalIdentifier: ROUTING_RULE_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconRoute',
  fields: columns([
    ['295b3b9c-2577-4ca9-9026-bda4023ff49a', ROUTING_RULE_FIELDS.name],
    ['c77bb4c3-8f86-44c8-9a9f-3626ae51c12b', ROUTING_RULE_FIELDS.priority],
    ['732a8da1-64bc-4540-8ba4-0356c0ded3ce', ROUTING_RULE_FIELDS.productType],
    ['9605b768-a511-4192-b12d-c3b6df52f2e1', ROUTING_RULE_FIELDS.source],
    ['8ebc7ab4-4be3-42a6-9a89-430998baf1fb', ROUTING_RULE_FIELDS.province],
    ['a464d195-b361-41be-8653-e566f45e950c', ROUTING_RULE_TEAM_FIELD_UNIVERSAL_IDENTIFIER],
    ['1b00245d-6649-4b25-a781-1ab40e337f61', ROUTING_RULE_FIELDS.active],
  ]),
});
