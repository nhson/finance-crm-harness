import { defineView, ViewType } from 'twenty-sdk/define';
import personField from '../fields/case/person.field';
import ownerField from '../fields/case/owner.field';
import { CASE_FIELDS, CASE_UNIVERSAL_IDENTIFIER } from '../objects/case.object';
import { columns, isEmpty, isNoneOf } from './view-filters';

export const UNASSIGNED_CASES_VIEW_UNIVERSAL_IDENTIFIER = '048e6521-e283-4a80-8794-347b8ad37978';

// Open Cases nobody owns yet: the service queue (spec 4.5).
export default defineView({
  universalIdentifier: UNASSIGNED_CASES_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Unassigned cases',
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconInboxOff',
  fields: columns([
    ['1d8cb238-4866-42a6-9ca1-866c0cc0cd7c', CASE_FIELDS.subject],
    ['d80239cf-482f-4233-be0f-4bf28d03f5d0', CASE_FIELDS.caseType],
    ['227b5899-edd2-4607-8d6a-a9bb38c294de', CASE_FIELDS.status],
    ['2d3ad36d-126a-4ec6-a26b-30a706dfd6dc', personField.config.universalIdentifier],
    ['03d6d9b2-913b-4a7f-b4cf-c90d4d08d855', ownerField.config.universalIdentifier],
    ['23f48667-4307-4f54-8394-17b1917c6adc', CASE_FIELDS.openedAt],
  ]),
  filters: [
    isNoneOf({ universalIdentifier: 'e753136a-13cb-4ba6-bfb0-526503c3b152' }, CASE_FIELDS.status, ['CLOSED']),
    isEmpty({ universalIdentifier: '23610ac1-da1d-493f-9431-184b1db842ca' }, ownerField.config.universalIdentifier),
  ],
});
