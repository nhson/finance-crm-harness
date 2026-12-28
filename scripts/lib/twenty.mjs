// Helpers shared by the ops scripts that talk to Twenty directly: its metadata GraphQL API, and
// its REST API for the few record calls they need.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// WORKSPACE_ENV_FILE points the scripts at another file, e.g. for a remote (VPS) instance, so its
// credentials never mix with the local stack's (docs/deployment.md). Unset: compose/workspace.env.
export const workspaceEnvPath = process.env.WORKSPACE_ENV_FILE
  ? resolve(process.env.WORKSPACE_ENV_FILE)
  : join(repoRoot, 'compose', 'workspace.env');
export const serverUrl = process.env.SERVER_URL ?? `http://localhost:${process.env.TWENTY_PORT ?? 3000}`;
export const API_KEY_EXPIRY = '2099-01-01T00:00:00Z';

export const parseEnv = (text) =>
  Object.fromEntries(
    text
      .split('\n')
      .filter((l) => l.includes('=') && !l.startsWith('#'))
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
  );

export const readWorkspaceEnv = () =>
  existsSync(workspaceEnvPath) ? parseEnv(readFileSync(workspaceEnvPath, 'utf8')) : null;

// Sets one KEY=value in compose/workspace.env, keeping the other lines and the file's mode 600.
export function setWorkspaceEnv(key, value) {
  const lines = readFileSync(workspaceEnvPath, 'utf8').split('\n').filter((l) => l !== '' && !l.startsWith(`${key}=`));
  writeFileSync(workspaceEnvPath, [...lines, `${key}=${value}`, ''].join('\n'), { mode: 0o600 });
}

// Calls Twenty's metadata GraphQL endpoint; `step` names the call in error messages.
export const gql = (step, query, variables = {}, token) => graphql('metadata', step, query, variables, token);

// Calls Twenty's records GraphQL endpoint (/graphql), as gql does the metadata one.
export const records = (step, query, variables = {}, token) => graphql('graphql', step, query, variables, token);

async function graphql(endpoint, step, query, variables, token) {
  const res = await fetch(`${serverUrl}/${endpoint}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: serverUrl,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok && !res.headers.get('content-type')?.includes('json')) {
    throw new Error(`${step} failed: HTTP ${res.status} from ${serverUrl} (is the stack up?)`);
  }
  const body = await res.json();
  if (body.errors?.length) {
    throw new Error(`${step} failed: ${body.errors.map((e) => e.message).join('; ')}`);
  }
  return body.data;
}

export async function apiKeyWorks(key) {
  const res = await fetch(`${serverUrl}/rest/people?limit=1`, { headers: { authorization: `Bearer ${key}` } });
  return res.ok;
}

// Exchanges a one-time login token for a workspace access token.
export async function accessTokenFromLoginToken(loginToken) {
  const { getAuthTokensFromLoginToken } = await gql(
    'getAuthTokensFromLoginToken',
    'mutation($loginToken:String!,$origin:String!){ getAuthTokensFromLoginToken(loginToken:$loginToken, origin:$origin){ tokens { accessOrWorkspaceAgnosticToken { token } } } }',
    { loginToken, origin: serverUrl },
  );
  return getAuthTokensFromLoginToken.tokens.accessOrWorkspaceAgnosticToken.token;
}

// A short-lived user access token for the admin. Some calls (creating API keys) refuse API keys.
export async function adminAccessToken({ email, password }) {
  const { getLoginTokenFromCredentials } = await gql(
    'getLoginTokenFromCredentials',
    'mutation($email:String!,$password:String!,$origin:String!){ getLoginTokenFromCredentials(email:$email, password:$password, origin:$origin){ loginToken { token } } }',
    { email, password, origin: serverUrl },
  );
  return accessTokenFromLoginToken(getLoginTokenFromCredentials.loginToken.token);
}

// Creates an API key bound to the role with this label and returns its token.
// `token` must be a user access token (see adminAccessToken), not an API key.
export async function createApiKeyForRole({ name, roleLabel, token }) {
  const { getRoles } = await gql('getRoles', '{ getRoles { id label } }', {}, token);
  const role = getRoles.find((r) => r.label === roleLabel);
  if (!role) throw new Error(`Role "${roleLabel}" not found in the workspace`);
  const { createApiKey } = await gql(
    'createApiKey',
    'mutation($input:CreateApiKeyInput!){ createApiKey(input:$input){ id } }',
    { input: { name, expiresAt: API_KEY_EXPIRY, roleId: role.id } },
    token,
  );
  const { generateApiKeyToken } = await gql(
    'generateApiKeyToken',
    'mutation($apiKeyId:UUID!,$expiresAt:String!){ generateApiKeyToken(apiKeyId:$apiKeyId, expiresAt:$expiresAt){ token } }',
    { apiKeyId: createApiKey.id, expiresAt: API_KEY_EXPIRY },
    token,
  );
  return generateApiKeyToken.token;
}

// Twenty fills a new workspace with demo People, Companies and Opportunities. They are the only
// records it creates itself (createdBy.source SYSTEM), so deleting those never touches anything a
// user, the facade or the pipeline wrote. Opportunities go first: they point at the other two.
// This is workspace setup by an ops script with the Admin key, not an outside system writing data,
// so ADR 0002 (outside systems go through the facade) does not apply.
export async function clearDemoRecords(apiKey) {
  const headers = { authorization: `Bearer ${apiKey}` };
  let deleted = 0;
  for (const object of ['opportunities', 'people', 'companies']) {
    // Deleted records leave the list, so asking again for the first page walks through them all.
    for (;;) {
      const res = await fetch(`${serverUrl}/rest/${object}?limit=200&filter=createdBy.source%5Beq%5D:SYSTEM`, { headers });
      if (!res.ok) throw new Error(`Listing demo ${object} failed: HTTP ${res.status}`);
      const records = (await res.json()).data?.[object] ?? [];
      if (records.length === 0) break;
      for (const { id } of records) {
        const del = await fetch(`${serverUrl}/rest/${object}/${id}`, { method: 'DELETE', headers });
        if (!del.ok) throw new Error(`Deleting a demo ${object} record failed: HTTP ${del.status}`);
        deleted++;
      }
    }
  }
  return deleted;
}
