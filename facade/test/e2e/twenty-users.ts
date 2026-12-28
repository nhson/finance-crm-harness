// Test users for the role check: real workspace members who sign in, as staff do.
import { randomBytes, randomUUID } from 'node:crypto';
import { inject } from 'vitest';

type GraphqlAnswer<T> = { data?: T; errors?: { message: string; extensions?: { code?: string } }[] };

/** Calls Twenty's records API (/graphql) or settings API (/metadata) and returns data and errors as they are. */
export async function twentyGraphql<T = any>(
  endpoint: 'graphql' | 'metadata',
  token: string,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<GraphqlAnswer<T>> {
  const { url } = inject('twenty');
  const res = await fetch(`${url}/${endpoint}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, origin: url },
    body: JSON.stringify({ query, variables }),
  });
  return (await res.json()) as GraphqlAnswer<T>;
}

async function must<T>(answer: Promise<GraphqlAnswer<T>>, step: string): Promise<T> {
  const { data, errors } = await answer;
  if (errors?.length || !data) throw new Error(`${step} failed: ${errors?.map((e) => e.message).join('; ')}`);
  return data;
}

async function signIn(email: string, password: string): Promise<string> {
  const { url } = inject('twenty');
  const login = await must<{ getLoginTokenFromCredentials: { loginToken: { token: string } } }>(
    twentyGraphql('metadata', '', 'mutation($email:String!,$password:String!,$origin:String!){ getLoginTokenFromCredentials(email:$email, password:$password, origin:$origin){ loginToken { token } } }', { email, password, origin: url }),
    'sign in',
  );
  const tokens = await must<{ getAuthTokensFromLoginToken: { tokens: { accessOrWorkspaceAgnosticToken: { token: string } } } }>(
    twentyGraphql('metadata', '', 'mutation($loginToken:String!,$origin:String!){ getAuthTokensFromLoginToken(loginToken:$loginToken, origin:$origin){ tokens { accessOrWorkspaceAgnosticToken { token } } } }', { loginToken: login.getLoginTokenFromCredentials.loginToken.token, origin: url }),
    'exchange login token',
  );
  return tokens.getAuthTokensFromLoginToken.tokens.accessOrWorkspaceAgnosticToken.token;
}

export const signInAsAdmin = () => {
  const { email, password } = inject('twentyAdmin');
  return signIn(email, password);
};

export type TestUser = { role: string; token: string; memberId?: string };

/**
 * Joins a new user to the workspace through its invite link, gives them the role, and signs them
 * in. The Admin role is the bootstrap admin itself.
 */
export async function createTestUser(adminToken: string, role: string): Promise<TestUser> {
  const { getRoles, currentWorkspace } = await must<{ getRoles: { id: string; label: string }[]; currentWorkspace: { id: string; inviteHash: string } }>(
    twentyGraphql('metadata', adminToken, '{ getRoles { id label } currentWorkspace { id inviteHash } }'),
    'read roles',
  );
  const roleId = getRoles.find((r) => r.label === role)?.id;
  if (!roleId) throw new Error(`No role "${role}" in the workspace`);

  const email = `role-check-${role.toLowerCase()}-${randomUUID().slice(0, 8)}@example.test`;
  const password = randomBytes(18).toString('base64url');
  await must(
    twentyGraphql('metadata', '', 'mutation($email:String!,$password:String!,$workspaceId:UUID!,$hash:String!){ signUpInWorkspace(email:$email, password:$password, workspaceId:$workspaceId, workspaceInviteHash:$hash){ workspace { id } } }', { email, password, workspaceId: currentWorkspace.id, hash: currentWorkspace.inviteHash }),
    `sign up the ${role} test user`,
  );
  const members = await must<{ workspaceMembers: { edges: { node: { id: string } }[] } }>(
    twentyGraphql('graphql', inject('twenty').adminKey, 'query($email:String){ workspaceMembers(filter:{ userEmail: { eq: $email } }){ edges { node { id } } } }', { email }),
    'find the test user',
  );
  const workspaceMemberId = members.workspaceMembers.edges[0]!.node.id;
  await must(
    twentyGraphql('metadata', adminToken, 'mutation($member:UUID!,$role:UUID!){ updateWorkspaceMemberRole(workspaceMemberId:$member, roleId:$role){ id } }', { member: workspaceMemberId, role: roleId }),
    `give the test user the ${role} role`,
  );
  return { role, token: await signIn(email, password), memberId: workspaceMemberId };
}

/** Removes test users left in the workspace, this run's and any an interrupted run left behind. */
export async function removeTestUsers(adminToken: string): Promise<void> {
  const members = await must<{ workspaceMembers: { edges: { node: { id: string } }[] } }>(
    twentyGraphql('graphql', inject('twenty').adminKey, '{ workspaceMembers(filter:{ userEmail: { like: "role-check-%@example.test" } }){ edges { node { id } } } }'),
    'find test users',
  );
  const remove = (id: string) =>
    twentyGraphql('metadata', adminToken, 'mutation($id:String!){ deleteUserFromWorkspace(workspaceMemberIdToDelete:$id){ id } }', { id });
  for (const { node } of members.workspaceMembers.edges) {
    const first = await remove(node.id);
    // A run killed between sign-up and the role step leaves a user with no role, whom Twenty will
    // not remove: give them the Member role first.
    if (first.errors?.some((e) => /No role found/.test(e.message))) {
      const { getRoles } = await must<{ getRoles: { id: string; label: string }[] }>(twentyGraphql('metadata', adminToken, '{ getRoles { id label } }'), 'read roles');
      await must(
        twentyGraphql('metadata', adminToken, 'mutation($member:UUID!,$role:UUID!){ updateWorkspaceMemberRole(workspaceMemberId:$member, roleId:$role){ id } }', {
          member: node.id,
          role: getRoles.find((r) => r.label === 'Member')!.id,
        }),
        'give a left-over test user a role',
      );
      await must(remove(node.id), 'remove a test user');
    } else {
      await must(Promise.resolve(first), 'remove a test user');
    }
  }
}

/** Reads the workspace's metadata as the admin key. */
export async function metadata<T = any>(query: string): Promise<T> {
  return must(twentyGraphql<T>('metadata', inject('twenty').adminKey, query), 'read metadata');
}
