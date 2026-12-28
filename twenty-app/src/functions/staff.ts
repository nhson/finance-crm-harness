// Who is calling a route, and what they may do. Everything here runs with the caller's own sign-in,
// except the role list, which only the App may read.
import { CoreApiClient } from 'twenty-client-sdk/core';
import { MetadataApiClient } from 'twenty-client-sdk/metadata';
import { picksOwner, type StaffRole } from '../logic/enter-lead';
import { membersByRole } from './crm';

let asPerson: CoreApiClient | undefined;
/** A records request with the caller's own access: refused if their role does not allow it. */
export const personGql = <T = any>(query: string, variables: Record<string, unknown> = {}): Promise<T> => {
  asPerson ??= new CoreApiClient();
  return (asPerson as any).executeMutationOrThrow({ query, variables });
};

/** Whether the caller may edit this record, not only read it: written as them with nothing changed. */
export async function mayEdit(object: 'Case' | 'WorkOrder', id: string, unchanged: Record<string, unknown>): Promise<boolean> {
  try {
    await personGql(`mutation($id: UUID!, $data: ${object}UpdateInput!) { update${object}(id: $id, data: $data) { id } }`, { id, data: unchanged });
    return true;
  } catch {
    return false;
  }
}

export type Member = { id: string; name: string };
const fullName = (name: { firstName: string; lastName: string }) => `${name.lastName} ${name.firstName}`.trim();

/** The signed-in workspace member, or undefined when it cannot be read. */
export async function currentMember(): Promise<Member | undefined> {
  try {
    const answer = await (new MetadataApiClient() as any).executeMutationOrThrow({
      query: '{ currentUser { workspaceMember { id name { firstName lastName } } } }',
      variables: {},
    });
    const member = answer.currentUser?.workspaceMember;
    return member ? { id: member.id, name: fullName(member.name) || 'một nhân viên' } : undefined;
  } catch {
    return undefined;
  }
}

const STAFF_ROLES: StaffRole[] = ['Admin', 'Manager', 'Sales', 'Service'];

/** The signed-in member with their staff role; undefined for anyone else, such as a new user with no role yet. */
export async function currentStaff(): Promise<(Member & { role: StaffRole }) | undefined> {
  const member = await currentMember();
  if (!member) return undefined;
  const role = (await membersByRole()).find((r) => r.members.some((m) => m.id === member.id))?.label;
  return STAFF_ROLES.includes(role as StaffRole) ? { ...member, role: role as StaffRole } : undefined;
}

/** The Manager or Admin calling, or undefined for anyone else. */
export async function callingManager() {
  const staff = await currentStaff();
  return staff && picksOwner(staff.role) ? staff : undefined;
}

/** Who may own a Lead: everyone with the Sales or Manager role, by name. */
export async function possibleOwners(): Promise<Member[]> {
  const roles = await membersByRole();
  return roles
    .filter((r) => r.label === 'Sales' || r.label === 'Manager')
    .flatMap((r) => r.members.map((m) => ({ id: m.id, name: fullName(m.name) || m.id })))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
}
