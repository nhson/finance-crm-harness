import { defineView, ViewType } from 'twenty-sdk/define';
import dueAtField from '../../fields/case/due-at.field';
import overdueField from '../../fields/case/overdue.field';
import ownerField from '../../fields/case/owner.field';
import pausedAtField from '../../fields/case/paused-at.field';
import warnedField from '../../fields/case/warned.field';
import { CASE_FIELDS, CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';
import { columns } from '../view-filters';

export const CASE_DEADLINE_VIEW_UNIVERSAL_IDENTIFIER = '1eb75297-6bf8-465d-af94-382058133d31';

// Case page, Work: where the Case stands against its deadline (CS-34, design 3.3).
export default defineView({
  universalIdentifier: CASE_DEADLINE_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Case: Deadline',
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  type: ViewType.FIELDS_WIDGET,
  icon: 'IconCalendarDue',
  fields: columns([
    ['29d2b547-2123-4a77-81b0-b15b801f373f', CASE_FIELDS.status],
    ['3cf02104-72ae-4d56-9df9-4930386b534c', dueAtField.config.universalIdentifier],
    // Shown while it waits on the customer: the deadline then stands still (Phase 1b spec 5.5).
    ['9eec808b-05ad-4c3d-b5f6-63ec54c8843e', pausedAtField.config.universalIdentifier],
    ['394be94f-7537-43a3-aa41-f6bc33e06669', overdueField.config.universalIdentifier],
    ['9c6e1ece-d4a4-4682-bd13-f7703fbcb019', warnedField.config.universalIdentifier],
    ['bbb0aaf6-626c-4345-a42b-63b590716728', ownerField.config.universalIdentifier],
  ]),
});
