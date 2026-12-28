import { defineView, ViewType } from 'twenty-sdk/define';
import personField from '../fields/case/person.field';
import ownerField from '../fields/case/owner.field';
import { CASE_FIELDS, CASE_UNIVERSAL_IDENTIFIER } from '../objects/case.object';
import { columns, isEmpty } from './view-filters';

export const CASES_WITHOUT_A_PERSON_VIEW_UNIVERSAL_IDENTIFIER = 'bec4123b-204c-493c-886a-8f0e3449fbdd';

// Cases saved on screen without a Person: Twenty cannot make the relation required (spec 4.4).
export default defineView({
  universalIdentifier: CASES_WITHOUT_A_PERSON_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Cases without a Person',
  objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  type: ViewType.TABLE,
  icon: 'IconUserOff',
  fields: columns([
    ['d97d4dc6-7ea5-49a6-985e-d46db1da0511', CASE_FIELDS.subject],
    ['8961cd74-7f94-4154-9528-aad8177abcd9', CASE_FIELDS.caseType],
    ['75021ba5-05e3-4d3f-9b2b-374ecb71b3ff', CASE_FIELDS.status],
    ['9482720b-deaa-433f-a30b-67e667e579ce', personField.config.universalIdentifier],
    ['1268e413-fdc0-4751-bcab-bacf465a5293', ownerField.config.universalIdentifier],
    ['a63b9fee-138d-4bd2-836f-54fe30599e36', CASE_FIELDS.openedAt],
  ]),
  filters: [
    isEmpty({ universalIdentifier: '3eb5d713-521e-478c-ac68-7da510ed9b31' }, personField.config.universalIdentifier),
  ],
});
