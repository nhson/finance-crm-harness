import { defineView, ViewType } from 'twenty-sdk/define';
import { CASE_ROUTING_FIELDS, CASE_ROUTING_UNIVERSAL_IDENTIFIER } from '../objects/case-routing.object';
import { CASE_ROUTING_TEAM_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/case-routing/team.field';
import { columns } from './view-filters';

export const CASE_ROUTING_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER = 'a8025b4c-7fc2-4377-8c8a-88aab340b36a';

// The settings view for managers (spec 6): every case routing record.
export default defineView({
  universalIdentifier: CASE_ROUTING_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Case routing',
  objectUniversalIdentifier: CASE_ROUTING_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconRoute2',
  fields: columns([
    ['fd0a5001-80a7-4262-b9b5-73e678d91a31', CASE_ROUTING_FIELDS.name],
    ['a05f7664-2f33-4c0b-b78a-6e9c290cdf7c', CASE_ROUTING_FIELDS.priority],
    ['7132a7d4-bb11-4287-b34a-d67bf6241225', CASE_ROUTING_FIELDS.caseType],
    ['2b80433a-ac98-4611-97cb-bf43f0bf86c1', CASE_ROUTING_TEAM_FIELD_UNIVERSAL_IDENTIFIER],
    ['5ff00ee7-fba6-4be9-9f2d-c258db4d298d', CASE_ROUTING_FIELDS.active],
  ]),
});
