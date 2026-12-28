import { defineView, ViewSortDirection, ViewType } from 'twenty-sdk/define';
import dueAtField from '../fields/case/due-at.field';
import overdueField from '../fields/case/overdue.field';
import ownerField from '../fields/case/owner.field';
import personField from '../fields/case/person.field';
import { CASE_FIELDS, CASE_UNIVERSAL_IDENTIFIER } from '../objects/case.object';
import { columns, isNoneOf, isTrue } from './view-filters';

export const OVERDUE_CASES_VIEW_UNIVERSAL_IDENTIFIER = '0125581f-03fc-4c3d-8193-2ded758db3ba';

// Open Cases past their deadline, longest overdue first (spec 5.7, 6; design 3.2): for Managers.
export default defineView({
  universalIdentifier: OVERDUE_CASES_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Overdue cases',
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconAlarm',
  fields: columns([
    ['8e054ce1-693c-446b-b13a-b8984dad60aa', CASE_FIELDS.subject],
    ['9f29188b-7c08-4308-ac70-9293a528b4de', dueAtField.config.universalIdentifier],
    ['12ff39b7-b57f-4cf2-8f37-d0be12573d70', CASE_FIELDS.caseType],
    ['6d3070a5-10fa-4024-827d-6b2b4932ce39', CASE_FIELDS.status],
    ['199ff3cd-b62d-4c58-9e3b-cc517d651410', ownerField.config.universalIdentifier],
    ['30151c74-e157-43d8-a973-15dfdc556ef1', personField.config.universalIdentifier],
    ['ca459351-a38b-4904-bcf6-d75e322cfa5a', CASE_FIELDS.openedAt],
  ]),
  filters: [
    isNoneOf({ universalIdentifier: '57c40a2f-7172-496a-bd98-231c1d8a970a' }, CASE_FIELDS.status, ['CLOSED']),
    isTrue({ universalIdentifier: '796840ec-22e1-48bc-96f4-d170756fd85b' }, overdueField.config.universalIdentifier),
  ],
  sorts: [{ universalIdentifier: 'bbf89ca5-d99f-4317-bc09-e9539bed4d1f', fieldMetadataUniversalIdentifier: dueAtField.config.universalIdentifier, direction: ViewSortDirection.ASC }],
});
