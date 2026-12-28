import { defineView, ViewSortDirection, ViewType } from 'twenty-sdk/define';
import ownerField from '../fields/case/owner.field';
import { CASE_FIELDS, CASE_UNIVERSAL_IDENTIFIER } from '../objects/case.object';
import { columns, isOneOf } from './view-filters';

export const COMPLAINTS_REGISTER_VIEW_UNIVERSAL_IDENTIFIER = 'db3d2d5c-e817-416e-8431-44b5ce33725d';

// Every complaint, open and closed, the newest first (Phase 1b spec 5.8, CS-49). A manager exports it
// with Twenty's own CSV export (spike S22).
export default defineView({
  universalIdentifier: COMPLAINTS_REGISTER_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Complaints register',
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconMessageReport',
  fields: columns([
    ['3f13d00e-5c28-47b1-bf64-48a0d42eb729', CASE_FIELDS.subject],
    ['dda6313c-61b9-45b1-a438-90a98acc9882', CASE_FIELDS.cause],
    ['f8db5380-699c-4376-aec3-966908a169a0', ownerField.config.universalIdentifier],
    ['86bed361-1cab-4f4c-8c6e-f2b7c5ebceba', CASE_FIELDS.openedAt],
    ['f08dab85-bd69-4345-b61f-9b07eba39fcd', CASE_FIELDS.closedAt],
    ['1f1b9dd5-a807-4c6e-a223-9a7b78fb0965', CASE_FIELDS.resolution],
  ]),
  filters: [isOneOf({ universalIdentifier: 'ae7a74f3-42e4-40ae-a711-a862fbebe063' }, CASE_FIELDS.caseType, ['COMPLAINT'])],
  sorts: [{ universalIdentifier: 'b917c000-adee-4cbc-aeb4-a6778bf42ba0', fieldMetadataUniversalIdentifier: CASE_FIELDS.openedAt, direction: ViewSortDirection.DESC }],
});
