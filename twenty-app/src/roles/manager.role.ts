import { defineRole, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, SystemPermissionFlag } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../objects/case.object';
import { CASE_APP_ONLY_FIELDS } from '../fields/case/app-only';
import { FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER } from '../objects/financial-account.object';
import { CONTACT_ATTEMPT_REACHED_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/contact-attempt/reached.field';
import { CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER } from '../objects/contact-attempt.object';
import { CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER } from '../objects/checklist-item.object';
import { OPPORTUNITY_APP_ONLY_FIELDS } from '../fields/opportunity/app-only';
import { LEAD_IMPORT_UNIVERSAL_IDENTIFIER } from '../objects/lead-import.object';
import { SETTINGS_OBJECT_UNIVERSAL_IDENTIFIERS } from '../objects/settings-objects';
import { WORK_ORDER_UNIVERSAL_IDENTIFIER } from '../objects/work-order.object';
import { WORK_ORDER_APP_ONLY_FIELDS } from '../fields/work-order/app-only';
import { objectPermission, recordAccess, STAFF_ROLE, SUPPORTING_RECORDS } from './permissions';

// Leads the sales and service teams: works People, Opportunities and Cases; reads Financial Accounts;
// keeps the settings (Teams, rules, deadlines, calendar, checklists) up to date (spec section 3).
export default defineRole({
  universalIdentifier: 'f6d7ed7e-4eb0-4150-b66a-4b9e305dedd0',
  label: 'Manager',
  description: 'Leads the sales and service teams: works People, Opportunities and Cases; reads Financial Accounts',
  icon: 'IconUserStar',
  ...STAFF_ROLE,
  // Twenty's own CSV export, of any list a manager can read (Phase 1b spec 3; spike S22).
  permissionFlagUniversalIdentifiers: [SystemPermissionFlag.EXPORT_CSV],
  recordsPermissions: {
    ...recordAccess('none'),
    objects: [
      ...SUPPORTING_RECORDS,
      objectPermission(STD.person.universalIdentifier, 'readCreateUpdate'),
      { ...objectPermission(STD.opportunity.universalIdentifier, 'readCreateUpdate'), uneditableFields: OPPORTUNITY_APP_ONLY_FIELDS },
      objectPermission(FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER, 'read'),
      ...SETTINGS_OBJECT_UNIVERSAL_IDENTIFIERS.map((id) => objectPermission(id, 'readCreateUpdate')),
      { ...objectPermission(CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER, 'readCreateUpdate'), uneditableFields: [CONTACT_ATTEMPT_REACHED_FIELD_UNIVERSAL_IDENTIFIER] },
      objectPermission(CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER, 'readCreateUpdate'),
      // Made by the Import leads page only; its batches, with customers' data, are for no role (Phase 1b spec 3).
      objectPermission(LEAD_IMPORT_UNIVERSAL_IDENTIFIER, 'read'),
      // The deadline and its flags are the App's (spec 5.7); the status changes by its button (ADR 0018).
      { ...objectPermission(CASE_UNIVERSAL_IDENTIFIER, 'readCreateUpdate'), uneditableFields: CASE_APP_ONLY_FIELDS },
      { ...objectPermission(WORK_ORDER_UNIVERSAL_IDENTIFIER, 'readCreateUpdate'), uneditableFields: WORK_ORDER_APP_ONLY_FIELDS },
    ],
  },
});
