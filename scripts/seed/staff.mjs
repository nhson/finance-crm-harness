// The seed's staff (Phase 1a spec 7): sales officers, service agents, back-office
// and card-operations staff, and two Team leads, each a
// real user who can sign in, placed in the placeholder Teams that `make apply` creates. Their
// passwords go to compose/staff-passwords.json (gitignored), so a walk-through can use them.
//
// Repeatable: a user who already exists is left as they are, and their membership is not doubled.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { adminAccessToken, gql, readWorkspaceEnv, records, repoRoot } from '../lib/twenty.mjs';

export const PASSWORDS_FILE = join(repoRoot, 'compose', 'staff-passwords.json');

// role: the App role; team: their membership; leads: the Teams they lead.
export const STAFF = [
  { email: 'lead.sales@crm.test', firstName: 'Quân', lastName: 'Trần Minh', role: 'Manager', leads: ['Loans', 'Cards'] },
  { email: 'lead.service@crm.test', firstName: 'Hà', lastName: 'Lê Thu', role: 'Manager', leads: ['Service', 'Back office', 'Card operations'] },
  { email: 'loans1@crm.test', firstName: 'An', lastName: 'Nguyễn Văn', role: 'Sales', team: 'Loans' },
  { email: 'loans2@crm.test', firstName: 'Lan', lastName: 'Phạm Thị', role: 'Sales', team: 'Loans' },
  { email: 'cards1@crm.test', firstName: 'Minh', lastName: 'Hoàng Đức', role: 'Sales', team: 'Cards' },
  { email: 'cards2@crm.test', firstName: 'Mai', lastName: 'Vũ Ngọc', role: 'Sales', team: 'Cards' },
  { email: 'service1@crm.test', firstName: 'Long', lastName: 'Đặng Hữu', role: 'Service', team: 'Service' },
  { email: 'service2@crm.test', firstName: 'Hương', lastName: 'Bùi Thị', role: 'Service', team: 'Service' },
  { email: 'service3@crm.test', firstName: 'Việt', lastName: 'Đỗ Quốc', role: 'Service', team: 'Service' },
  { email: 'backoffice1@crm.test', firstName: 'Thảo', lastName: 'Ngô Phương', role: 'Service', team: 'Back office' },
  { email: 'backoffice2@crm.test', firstName: 'Tuấn', lastName: 'Phan Anh', role: 'Service', team: 'Back office' },
  { email: 'cardops1@crm.test', firstName: 'Khánh', lastName: 'Lý Gia', role: 'Service', team: 'Card operations' },
  { email: 'cardops2@crm.test', firstName: 'Ngân', lastName: 'Trịnh Kim', role: 'Service', team: 'Card operations' },
];
// The most open Leads (sales) or Cases (service) a member holds (spec 4.1, placeholder).
export const LIMITS = { Sales: 30, Service: 20 };

const fullName = (person) => `${person.lastName} ${person.firstName}`;

async function memberByEmail(adminKey, email) {
  const answer = await records('find member', 'query($email:String){ workspaceMembers(filter:{ userEmail: { eq: $email } }){ edges { node { id } } } }', { email }, adminKey);
  return answer.workspaceMembers.edges[0]?.node.id;
}

export async function seedStaff() {
  const ws = readWorkspaceEnv();
  if (!ws?.TWENTY_ADMIN_API_KEY) throw new Error('compose/workspace.env is missing: run `make setup` first');
  const adminKey = ws.TWENTY_ADMIN_API_KEY;
  const adminToken = await adminAccessToken({ email: ws.TWENTY_ADMIN_EMAIL, password: ws.TWENTY_ADMIN_PASSWORD });
  const { getRoles, currentWorkspace } = await gql('read roles', '{ getRoles { id label } currentWorkspace { id inviteHash } }', {}, adminToken);
  const passwords = existsSync(PASSWORDS_FILE) ? JSON.parse(readFileSync(PASSWORDS_FILE, 'utf8')) : {};

  const { teams } = await records('read teams', '{ teams { edges { node { id name leadId } } } }', {}, adminKey);
  const teamIds = new Map(teams.edges.map(({ node }) => [node.name, node.id]));
  for (const name of new Set(STAFF.flatMap((p) => [p.team, ...(p.leads ?? [])]).filter(Boolean))) {
    if (!teamIds.has(name)) throw new Error(`Team "${name}" is missing: run \`make apply\` (it creates the placeholder Teams)`);
  }

  let created = 0;
  for (const person of STAFF) {
    let memberId = await memberByEmail(adminKey, person.email);
    if (!memberId) {
      const password = randomBytes(12).toString('base64url');
      await gql(
        `sign up ${person.email}`,
        'mutation($email:String!,$password:String!,$workspaceId:UUID!,$hash:String!){ signUpInWorkspace(email:$email, password:$password, workspaceId:$workspaceId, workspaceInviteHash:$hash){ workspace { id } } }',
        { email: person.email, password, workspaceId: currentWorkspace.id, hash: currentWorkspace.inviteHash },
      );
      passwords[person.email] = password;
      // Saved after each user, so an interrupted run never loses a password it made.
      writeFileSync(PASSWORDS_FILE, JSON.stringify(passwords, null, 2) + '\n', { mode: 0o600 });
      memberId = await memberByEmail(adminKey, person.email);
      const roleId = getRoles.find((r) => r.label === person.role)?.id;
      await gql('give role', 'mutation($member:UUID!,$role:UUID!){ updateWorkspaceMemberRole(workspaceMemberId:$member, roleId:$role){ id } }', { member: memberId, role: roleId }, adminToken);
      await records(
        'name member',
        'mutation($id:UUID!,$data:WorkspaceMemberUpdateInput!){ updateWorkspaceMember(id:$id, data:$data){ id } }',
        { id: memberId, data: { name: { firstName: person.firstName, lastName: person.lastName } } },
        adminKey,
      );
      created++;
    }

    for (const team of person.leads ?? []) {
      await records('set Team lead', 'mutation($id:UUID!,$lead:UUID!){ updateTeam(id:$id, data:{ leadId: $lead }){ id } }', { id: teamIds.get(team), lead: memberId }, adminKey);
    }
    if (person.team) {
      const teamId = teamIds.get(person.team);
      const existing = await records(
        'find membership',
        'query($team:UUID!,$member:UUID!){ teamMemberships(filter:{ teamId: { eq: $team }, memberId: { eq: $member } }){ totalCount } }',
        { team: teamId, member: memberId },
        adminKey,
      );
      if (existing.teamMemberships.totalCount === 0) {
        await records(
          'add membership',
          'mutation($data:TeamMembershipCreateInput!){ createTeamMembership(data:$data){ id } }',
          { data: { name: `${person.team}: ${fullName(person)}`, teamId, memberId, limit: LIMITS[person.role], available: true } },
          adminKey,
        );
      }
    }
  }
  return `Staff: ${created} created, ${STAFF.length - created} already there. Passwords: ${PASSWORDS_FILE}`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedStaff()
    .then((message) => console.log(message))
    .catch((error) => {
      console.error(error.message);
      process.exit(1);
    });
}
