// Lists the CRM's users (Twenty workspace members) with their role, or shows one user in full.
//
//   node scripts/users.mjs                  table of every user: name, email, role, ids
//   node scripts/users.mjs admin@crm.test   every field Twenty holds for that user, plus the role
//   node scripts/users.mjs --json           the list as JSON, for other tools
//
// Uses the Admin API key from compose/workspace.env (or WORKSPACE_ENV_FILE, e.g. for the VPS),
// because reading roles needs the Admin role's settings permission.
import { gql, readWorkspaceEnv, serverUrl, workspaceEnvPath } from './lib/twenty.mjs';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const email = args.find((a) => !a.startsWith('--'))?.toLowerCase();

const env = readWorkspaceEnv();
const apiKey = env?.TWENTY_ADMIN_API_KEY;
if (!apiKey) {
  console.error(`No TWENTY_ADMIN_API_KEY in ${workspaceEnvPath}. Run make bootstrap first.`);
  process.exit(1);
}

async function workspaceMembers() {
  const members = [];
  let cursor;
  do {
    const url = new URL(`${serverUrl}/rest/workspaceMembers`);
    url.searchParams.set('limit', '200');
    if (cursor) url.searchParams.set('starting_after', cursor);
    const res = await fetch(url, { headers: { authorization: `Bearer ${apiKey}` } });
    if (!res.ok) throw new Error(`Listing workspace members failed: HTTP ${res.status} from ${serverUrl}`);
    const body = await res.json();
    members.push(...body.data.workspaceMembers);
    cursor = body.pageInfo?.hasNextPage ? body.pageInfo.endCursor : undefined;
  } while (cursor);
  return members;
}

async function rolesByMemberId() {
  const { getRoles } = await gql('getRoles', '{ getRoles { label workspaceMembers { id } } }', {}, apiKey);
  const roles = new Map();
  for (const role of getRoles) for (const { id } of role.workspaceMembers) roles.set(id, role.label);
  return roles;
}

const [members, roles] = await Promise.all([workspaceMembers(), rolesByMemberId()]);
const withRole = members.map((m) => ({ ...m, role: roles.get(m.id) ?? null }));

if (email) {
  const user = withRole.find((m) => m.userEmail?.toLowerCase() === email);
  if (!user) {
    console.error(`No user with email ${email} in the workspace at ${serverUrl}.`);
    process.exit(1);
  }
  const { searchVector, ...shown } = user;
  console.log(JSON.stringify(shown, null, 2));
} else if (asJson) {
  console.log(
    JSON.stringify(
      withRole.map((m) => ({
        workspaceMemberId: m.id,
        userId: m.userId,
        email: m.userEmail,
        firstName: m.name?.firstName ?? '',
        lastName: m.name?.lastName ?? '',
        role: m.role,
        createdAt: m.createdAt,
      })),
      null,
      2,
    ),
  );
} else {
  console.table(
    withRole.map((m) => ({
      name: `${m.name?.firstName ?? ''} ${m.name?.lastName ?? ''}`.trim(),
      email: m.userEmail,
      role: m.role ?? '(none)',
      workspaceMemberId: m.id,
      createdAt: m.createdAt?.slice(0, 10),
    })),
  );
  console.log(`${withRole.length} user(s) at ${serverUrl}`);
}
