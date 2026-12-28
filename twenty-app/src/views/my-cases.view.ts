import { defineView, ViewType } from 'twenty-sdk/define';
import personField from '../fields/case/person.field';
import ownerField from '../fields/case/owner.field';
import dueAtField from '../fields/case/due-at.field';
import warnedField from '../fields/case/warned.field';
import { CASE_FIELDS, CASE_UNIVERSAL_IDENTIFIER } from '../objects/case.object';
import { columns, isMe, isNoneOf } from './view-filters';

export const MY_CASES_VIEW_UNIVERSAL_IDENTIFIER = 'f763000f-1db6-45ba-9b46-bbb88576190a';

// Open Cases the viewer owns (spec 4.5), with their deadline.
export default defineView({
  universalIdentifier: MY_CASES_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'My cases',
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconInbox',
  fields: columns([
    ['fb153770-f6ef-481b-886a-27f927e8ff0e', CASE_FIELDS.subject],
    ['eeb2a8ee-c3c9-4cd3-aae7-0253557d2bac', CASE_FIELDS.caseType],
    ['73ecde3c-8063-4b14-9dfa-22e8a3e1dd16', CASE_FIELDS.status],
    ['857d135b-20ee-436a-9cf1-9b75fb32a130', personField.config.universalIdentifier],
    ['2c31ac0a-eda5-4fc9-bb35-16f319dff544', ownerField.config.universalIdentifier],
    ['ac6aa2db-5b56-4484-bbf2-8737733b27e0', CASE_FIELDS.openedAt],
    // The deadline and whether its owner was warned (design 3.2, spec 5.7).
    ['b5071059-c341-4add-b62c-9c22a8dee832', dueAtField.config.universalIdentifier],
    ['c3aaad8b-7c76-4875-93ac-6471e8f41651', warnedField.config.universalIdentifier],
  ]),
  filters: [
    isNoneOf({ universalIdentifier: 'a76e95eb-142b-4e66-b017-362f2d122aca' }, CASE_FIELDS.status, ['CLOSED']),
    isMe({ universalIdentifier: 'dd3571ce-8c25-4ee4-9b0f-c4dad195456d' }, ownerField.config.universalIdentifier),
  ],
});
