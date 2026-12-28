// The App's own facade key (caller `crm`, ADR 0016). It is kept in a secret variable of the App,
// which only the App's server code can read (spike S21); `make apply` copies it there.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gql, parseEnv, repoRoot } from './twenty.mjs';

/**
 * The `crm` caller's key: on the VPS from its workspace file (VPS_FACADE_CRM_KEY, copied from
 * Coolify), locally from FACADE_API_KEYS in compose/.env.
 */
export function crmKeyFrom({ workspace, composeEnv, remote }) {
  if (remote) return workspace.VPS_FACADE_CRM_KEY || undefined;
  const pair = (composeEnv.FACADE_API_KEYS ?? '').split(',').find((p) => p.startsWith('crm:'));
  return pair?.slice('crm:'.length) || undefined;
}

export async function setAppFacadeKey({ workspace, customAppId, adminKey }) {
  const remote = !!process.env.WORKSPACE_ENV_FILE;
  const composeEnvPath = join(repoRoot, 'compose', '.env');
  const key = crmKeyFrom({ workspace, remote, composeEnv: existsSync(composeEnvPath) ? parseEnv(readFileSync(composeEnvPath, 'utf8')) : {} });
  if (!key) {
    throw new Error(
      remote
        ? 'VPS_FACADE_CRM_KEY is missing from the workspace file: copy SERVICE_HEX_32_FACADECRM from Coolify (docs/deployment.md section 8)'
        : 'FACADE_API_KEYS in compose/.env has no crm key: run `make env`, then `make apply` again',
    );
  }
  await gql(
    'updateOneApplicationVariable',
    'mutation($key: String!, $value: String!, $applicationId: UUID!) { updateOneApplicationVariable(key: $key, value: $value, applicationId: $applicationId) }',
    { key: 'FACADE_API_KEY', value: key, applicationId: customAppId },
    adminKey,
  );
  return "The App's facade key is set.";
}
