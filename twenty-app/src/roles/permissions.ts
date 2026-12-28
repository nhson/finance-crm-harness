// Record permissions for the App's roles (spec section 3). No role but Twenty's own Admin deletes,
// and every role is closed by default: it lists each object it may use, so an object added later
// stays closed until a role names it.
import { STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

export type ObjectAccess = 'none' | 'read' | 'readCreateUpdate';

export const recordAccess = (access: ObjectAccess) => ({
  canReadAllRecords: access !== 'none',
  canCreateAllRecords: access === 'readCreateUpdate',
  canUpdateAllRecords: access === 'readCreateUpdate',
  canSoftDeleteAllRecords: false,
  canDestroyAllRecords: false,
});

export const objectPermission = (objectUniversalIdentifier: string, access: ObjectAccess) => ({
  objectUniversalIdentifier,
  ...recordAccess(access),
});

// What staff need around the business records, beyond the role table: notes, tasks and files on
// a record; who is who, to pick an owner; companies an Opportunity may name; a record's history.
export const SUPPORTING_RECORDS = [
  objectPermission(STD.note.universalIdentifier, 'readCreateUpdate'),
  objectPermission(STD.noteTarget.universalIdentifier, 'readCreateUpdate'),
  objectPermission(STD.task.universalIdentifier, 'readCreateUpdate'),
  objectPermission(STD.taskTarget.universalIdentifier, 'readCreateUpdate'),
  objectPermission(STD.attachment.universalIdentifier, 'readCreateUpdate'),
  objectPermission(STD.workspaceMember.universalIdentifier, 'read'),
  objectPermission(STD.company.universalIdentifier, 'read'),
  objectPermission(STD.timelineActivity.universalIdentifier, 'read'),
];

// A role people hold: never an API key or an agent, never settings.
export const STAFF_ROLE = {
  canUpdateAllSettings: false,
  canAccessAllTools: false,
  canAccessAllAgentChatChannels: false,
  canBeAssignedToUsers: true,
  canBeAssignedToAgents: false,
  canBeAssignedToApiKeys: false,
};
