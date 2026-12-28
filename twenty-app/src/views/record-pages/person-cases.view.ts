import { defineView, ViewSortDirection, ViewType } from 'twenty-sdk/define';
import dueAtField from '../../fields/case/due-at.field';
import overdueField from '../../fields/case/overdue.field';
import ownerField from '../../fields/case/owner.field';
import { CASE_PERSON_FIELD_UNIVERSAL_IDENTIFIER } from '../../fields/case/person.field';
import { CASE_FIELDS, CASE_UNIVERSAL_IDENTIFIER } from '../../objects/case.object';
import { columns, ofOpenRecord } from '../view-filters';

export const PERSON_CASES_VIEW_UNIVERSAL_IDENTIFIER = 'b8e5b45c-7947-482d-85f8-530e0af7b663';

// Person page, Cases: open first, since Closed sorts last, then newest (design 3.1).
export default defineView({
  universalIdentifier: PERSON_CASES_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Person: Cases',
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE_WIDGET,
  icon: 'IconLifebuoy',
  fields: columns([
    ['087c4dda-f5a8-48e5-bbcf-6cbf6e736d9d', CASE_FIELDS.subject],
    ['2cd95837-0545-4b43-b299-312bf8439321', CASE_FIELDS.caseType],
    ['0c77e967-980c-45e9-9644-f05498dba579', CASE_FIELDS.status],
    ['f2c1dea6-b691-4ff5-83a9-ae08c4635a56', dueAtField.config.universalIdentifier],
    ['e233d8a2-b5d3-475b-9c43-4738e6bbd270', overdueField.config.universalIdentifier],
    ['99a7df47-a23b-4a6e-9e14-03edf0cd975e', ownerField.config.universalIdentifier],
  ]),
  filters: [ofOpenRecord('c704174f-14e6-4bf3-9bbe-37d9ffd01453', CASE_PERSON_FIELD_UNIVERSAL_IDENTIFIER)],
  sorts: [
    { universalIdentifier: '2e1f9eea-efda-4b45-9a4f-235f472728fe', fieldMetadataUniversalIdentifier: CASE_FIELDS.status, direction: ViewSortDirection.ASC },
    { universalIdentifier: '5703ba48-b69e-4ce9-abbc-93ba1fd2bb9e', fieldMetadataUniversalIdentifier: CASE_FIELDS.openedAt, direction: ViewSortDirection.DESC },
  ],
});
