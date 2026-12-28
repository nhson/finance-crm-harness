// Changes to Twenty's standard metadata that a Twenty App cannot make (spike S1: stages, the
// Companies menu, email uniqueness), applied through
// the metadata API after `twenty app apply`. Each step reads the current state first and changes
// nothing when it already matches, so running it again is safe.
import { randomUUID } from 'node:crypto';
import { gql } from './twenty.mjs';

// Opportunity stages, in pipeline order (spec 4.2), with the colour code of docs/design/phase-1a-ui.md
// (section 2.3), worded as in twenty-app/src/logic/labels.ts. NEW is Twenty's own option and is kept.
export const STAGES = [
  ['NEW', 'Mới', 'blue'],
  ['CONTACTED', 'Đã liên hệ', 'sky'],
  ['QUALIFIED', 'Đủ điều kiện', 'sky'],
  ['APPLICATION', 'Nộp hồ sơ', 'sky'],
  ['IN_ASSESSMENT', 'Đang thẩm định', 'yellow'],
  ['APPROVED', 'Đã duyệt', 'jade'],
  ['DECLINED', 'Bị từ chối', 'red'],
  ['FUNDED', 'Đã giải ngân', 'green'],
  ['LOST', 'Không thành công', 'red'],
];

async function standardObjects(adminKey) {
  const { objects } = await gql(
    'objects',
    '{ objects(paging:{first:200}) { edges { node { id nameSingular fields(paging:{first:300}) { edges { node { id name options isUnique } } } } } } }',
    {},
    adminKey,
  );
  return new Map(objects.edges.map(({ node }) => [node.nameSingular, node]));
}

// Twenty's own stage options cannot be removed, only deactivated: they go inactive, after ours.
export function desiredStageOptions(current) {
  const byValue = new Map(current.map((o) => [o.value, o]));
  const ours = STAGES.map(([value, label, color], position) => ({
    id: byValue.get(value)?.id ?? randomUUID(),
    value,
    label,
    color,
    position,
    isActive: true,
  }));
  const retired = current
    .filter((o) => !STAGES.some(([value]) => value === o.value))
    .map((o, i) => ({ ...o, position: STAGES.length + i, isActive: false }));
  return [...ours, ...retired];
}

const sameOptions = (a, b) =>
  JSON.stringify(a.map((o) => [o.value, o.label, o.color, o.position, o.isActive !== false])) ===
  JSON.stringify(b.map((o) => [o.value, o.label, o.color, o.position, o.isActive !== false]));

async function setStages(objects, adminKey) {
  const stage = objects.get('opportunity').fields.edges.map((e) => e.node).find((f) => f.name === 'stage');
  const current = [...stage.options].sort((a, b) => a.position - b.position);
  const desired = desiredStageOptions(current);
  if (sameOptions(current, desired)) return 'Opportunity stages already set.';
  await gql(
    'updateOneField (stage)',
    'mutation($input:UpdateOneFieldMetadataInput!){ updateOneField(input:$input){ id } }',
    { input: { id: stage.id, update: { options: desired } } },
    adminKey,
  );
  return 'Opportunity stages set.';
}

// Twenty makes a Person's email unique; ours is not an identity (ADR 0005): family members share
// addresses, and identity is phone, national ID and customer ID.
async function allowSharedEmails(objects, adminKey) {
  const emails = objects.get('person').fields.edges.map((e) => e.node).find((f) => f.name === 'emails');
  if (!emails.isUnique) return 'Person emails already allowed to repeat.';
  await gql(
    'updateOneField (person emails)',
    'mutation($input:UpdateOneFieldMetadataInput!){ updateOneField(input:$input){ id } }',
    { input: { id: emails.id, update: { isUnique: false } } },
    adminKey,
  );
  return 'Person emails allowed to repeat.';
}

async function hideCompanies(objects, adminKey) {
  const companyId = objects.get('company').id;
  const { navigationMenuItems } = await gql(
    'navigationMenuItems',
    '{ navigationMenuItems { id type targetObjectMetadataId isActive } }',
    {},
    adminKey,
  );
  const shown = navigationMenuItems.filter((i) => i.targetObjectMetadataId === companyId && i.isActive !== false);
  for (const item of shown) {
    await gql(
      'updateNavigationMenuItem (Companies)',
      'mutation($input:UpdateOneNavigationMenuItemInput!){ updateNavigationMenuItem(input:$input){ id } }',
      { input: { id: item.id, update: { isActive: false } } },
      adminKey,
    );
  }
  return shown.length ? 'Companies hidden from navigation.' : 'Companies already hidden from navigation.';
}

// Twenty gives every new member the workspace's default role ("Member"), which can edit and delete
// every record. Ours is a holding role until an admin assigns Manager, Sales or Service: it reads,
// nothing more. Found as the default role, so a rename cannot leave it open.
const READ_ONLY_MEMBER = {
  canReadAllObjectRecords: true,
  canUpdateAllObjectRecords: false,
  canSoftDeleteAllObjectRecords: false,
  canDestroyAllObjectRecords: false,
  canUpdateAllSettings: false,
  canAccessAllTools: false,
  canAccessAllAgentChatChannels: false,
};

async function makeMemberReadOnly(adminKey) {
  const fields = Object.keys(READ_ONLY_MEMBER).join(' ');
  const { getRoles, currentWorkspace } = await gql(
    'getRoles',
    `{ getRoles { id label ${fields} } currentWorkspace { defaultRole { id } } }`,
    {},
    adminKey,
  );
  const member = getRoles.find((r) => r.id === currentWorkspace.defaultRole?.id);
  if (!member) throw new Error('The workspace has no default role for new members to restrict');
  if (member.label === 'Admin') throw new Error('The default role for new members is Admin: set it to Member in Settings → Roles');
  if (Object.entries(READ_ONLY_MEMBER).every(([flag, value]) => member[flag] === value)) {
    return `Default role for new members (${member.label}) already read-only.`;
  }
  await gql(
    'updateOneRole (Member)',
    'mutation($input:UpdateRoleInput!){ updateOneRole(updateRoleInput:$input){ id } }',
    { input: { id: member.id, update: READ_ONLY_MEMBER } },
    adminKey,
  );
  return `Default role for new members (${member.label}) made read-only.`;
}

export async function applyStandardSettings(adminKey) {
  const objects = await standardObjects(adminKey);
  console.log(await setStages(objects, adminKey));
  console.log(await hideCompanies(objects, adminKey));
  console.log(await allowSharedEmails(objects, adminKey));
  console.log(await makeMemberReadOnly(adminKey));
}
