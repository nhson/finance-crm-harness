import { defineRole, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../objects/case.object';
import { FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER } from '../objects/financial-account.object';
import { objectPermission, recordAccess } from './permissions';

const INTEGRATION_ROLE_UNIVERSAL_IDENTIFIER = '3acc13e1-13b2-4f0d-8037-4ae4a4403164';


// Held only by the API facade's key (spec section 3).
export default defineRole({
  universalIdentifier: INTEGRATION_ROLE_UNIVERSAL_IDENTIFIER,
  label: 'Integration',
  description: 'The API facade. Creates and updates business records; no deletes, no settings.',
  icon: 'IconPlugConnected',
  canUpdateAllSettings: false,
  canAccessAllTools: false,
  canAccessAllAgentChatChannels: false,
  canBeAssignedToUsers: false,
  canBeAssignedToAgents: false,
  canBeAssignedToApiKeys: true,
  recordsPermissions: {
    ...recordAccess('none'),
    objects: [
      objectPermission(STD.person.universalIdentifier, 'readCreateUpdate'),
      objectPermission(STD.opportunity.universalIdentifier, 'readCreateUpdate'),
      objectPermission(FINANCIAL_ACCOUNT_UNIVERSAL_IDENTIFIER, 'readCreateUpdate'),
      objectPermission(CASE_UNIVERSAL_IDENTIFIER, 'readCreateUpdate'),
    ],
  },
});
