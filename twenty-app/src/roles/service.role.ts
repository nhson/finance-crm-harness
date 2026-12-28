import { defineRole, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../objects/case.object';
import { CASE_APP_ONLY_FIELDS } from '../fields/case/app-only';
import { FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER } from '../objects/financial-account.object';
import { CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER } from '../objects/contact-attempt.object';
import { CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER } from '../objects/checklist-item.object';
import { SETTINGS_OBJECT_UNIVERSAL_IDENTIFIERS } from '../objects/settings-objects';
import { WORK_ORDER_UNIVERSAL_IDENTIFIER } from '../objects/work-order.object';
import { WORK_ORDER_APP_ONLY_FIELDS } from '../fields/work-order/app-only';
import { objectPermission, recordAccess, STAFF_ROLE, SUPPORTING_RECORDS } from './permissions';

// Works People and Cases; reads Opportunities and Financial Accounts (spec section 3).
export default defineRole({
  universalIdentifier: '0a57a556-ab87-413b-88b0-826022928530',
  label: 'Service',
  description: 'Works People and Cases; reads Opportunities and Financial Accounts',
  icon: 'IconLifebuoy',
  ...STAFF_ROLE,
  recordsPermissions: {
    ...recordAccess('none'),
    objects: [
      ...SUPPORTING_RECORDS,
      objectPermission(STD.person.universalIdentifier, 'readCreateUpdate'),
      objectPermission(STD.opportunity.universalIdentifier, 'read'),
      objectPermission(FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER, 'read'),
      ...SETTINGS_OBJECT_UNIVERSAL_IDENTIFIERS.map((id) => objectPermission(id, 'read')),
      objectPermission(CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER, 'read'),
      objectPermission(CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER, 'read'),
      // The deadline and its flags are the App's (spec 5.7); the status changes by its button (ADR 0018).
      { ...objectPermission(CASE_UNIVERSAL_IDENTIFIER, 'readCreateUpdate'), uneditableFields: CASE_APP_ONLY_FIELDS },
      { ...objectPermission(WORK_ORDER_UNIVERSAL_IDENTIFIER, 'readCreateUpdate'), uneditableFields: WORK_ORDER_APP_ONLY_FIELDS },
    ],
  },
});
