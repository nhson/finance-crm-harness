import { defineRole, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../objects/case.object';
import { FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER } from '../objects/financial-account.object';
import { CONTACT_ATTEMPT_REACHED_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/contact-attempt/reached.field';
import { CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER } from '../objects/contact-attempt.object';
import { CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER } from '../objects/checklist-item.object';
import { OPPORTUNITY_APP_ONLY_FIELDS } from '../fields/opportunity/app-only';
import { SETTINGS_OBJECT_UNIVERSAL_IDENTIFIERS } from '../objects/settings-objects';
import { objectPermission, recordAccess, STAFF_ROLE, SUPPORTING_RECORDS } from './permissions';

// Works People and Opportunities; reads Financial Accounts; no Cases (spec section 3).
export default defineRole({
  universalIdentifier: 'b064e755-9d45-4b27-9e1e-8402c816f422',
  label: 'Sales',
  description: 'Works People and Opportunities; reads Financial Accounts; no Cases',
  icon: 'IconCoin',
  ...STAFF_ROLE,
  recordsPermissions: {
    ...recordAccess('none'),
    objects: [
      ...SUPPORTING_RECORDS,
      objectPermission(STD.person.universalIdentifier, 'readCreateUpdate'),
      { ...objectPermission(STD.opportunity.universalIdentifier, 'readCreateUpdate'), uneditableFields: OPPORTUNITY_APP_ONLY_FIELDS },
      objectPermission(FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER, 'read'),
      ...SETTINGS_OBJECT_UNIVERSAL_IDENTIFIERS.map((id) => objectPermission(id, 'read')),
      { ...objectPermission(CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER, 'readCreateUpdate'), uneditableFields: [CONTACT_ATTEMPT_REACHED_FIELD_UNIVERSAL_IDENTIFIER] },
      objectPermission(CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER, 'readCreateUpdate'),
      objectPermission(CASE_UNIVERSAL_IDENTIFIER, 'none'),
    ],
  },
});
