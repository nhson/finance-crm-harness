#!/usr/bin/env node
// Applies the Twenty App in twenty-app/ to the workspace, as its Custom application (ADR 0007),
// then makes sure the API facade has an API key bound to the Integration role.
//
//   1. sign the Twenty CLI in with the admin API key from compose/workspace.env
//   2. look up this workspace's Custom application identifier
//   3. set what an App cannot: Opportunity stages, Companies hidden, a read-only Member role
//      (lib/standard-settings.mjs). First, because the App's saved views filter on the stages.
//   4. `twenty app apply` with that identifier
//   5. where Twenty put a view's two sorts the wrong way round, remove one and apply once more
//      (lib/view-sorts.mjs)
//   6. give the App its own facade key (lib/facade-key.mjs)
//   7. create the placeholder settings where a settings object is still empty (lib/settings.mjs)
//   8. delete what the workspace should no longer have: Twenty's demo workflows and views the
//      App has dropped (lib/retired.mjs)
//   9. name the workspace and give it its logo (lib/branding.mjs)
//  10. create the Integration API key if compose/workspace.env has none that works
//
// Running it again changes nothing.

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  adminAccessToken,
  apiKeyWorks,
  createApiKeyForRole,
  gql,
  readWorkspaceEnv,
  repoRoot,
  serverUrl,
  setWorkspaceEnv,
} from './lib/twenty.mjs';
import { applyStandardSettings } from './lib/standard-settings.mjs';
import { applyBranding } from './lib/branding.mjs';
import { setAppFacadeKey } from './lib/facade-key.mjs';
import { deleteRetiredViews, deleteRetiredWorkflows } from './lib/retired.mjs';
import { ensurePlaceholderSettings } from './lib/settings.mjs';
import { removeMisplacedSorts } from './lib/view-sorts.mjs';

const appDir = join(repoRoot, 'twenty-app');

// Yarn 4 comes through corepack, which sits next to the node binary.
const yarnEnv = {
  ...process.env,
  COREPACK_ENABLE_DOWNLOAD_PROMPT: '0',
  PATH: `${dirname(process.execPath)}:${process.env.PATH}`,
};

function run(step, command, args, { input, env = yarnEnv } = {}) {
  const result = spawnSync(command, args, {
    cwd: appDir,
    env,
    input,
    stdio: [input === undefined ? 'inherit' : 'pipe', 'inherit', 'inherit'],
  });
  if (result.status !== 0) throw new Error(`${step} failed (exit ${result.status})`);
}

async function main() {
  const ws = readWorkspaceEnv();
  if (!ws?.TWENTY_ADMIN_API_KEY) throw new Error('compose/workspace.env is missing: run `make bootstrap` first');
  const adminKey = ws.TWENTY_ADMIN_API_KEY;

  if (!existsSync(join(appDir, 'node_modules'))) {
    run('yarn install', 'corepack', ['yarn', 'install', '--immutable']);
  }

  run('twenty auth login', 'corepack', ['yarn', 'twenty', 'auth', 'login', '--with-token', '--url', serverUrl, '--name', 'finance-crm', '--use', '--replace'], {
    input: adminKey,
  });

  const { currentWorkspace } = await gql(
    'workspaceCustomApplication',
    '{ currentWorkspace { workspaceCustomApplication { id universalIdentifier } } }',
    {},
    adminKey,
  );
  const customAppId = currentWorkspace.workspaceCustomApplication.universalIdentifier;

  await applyStandardSettings(adminKey);

  const applyApp = () =>
    run('twenty app apply', 'corepack', ['yarn', 'twenty', 'app', 'apply', '--yes', '--no-input'], {
      env: { ...yarnEnv, TWENTY_CUSTOM_APP_ID: customAppId },
    });
  applyApp();
  if (await removeMisplacedSorts(adminKey)) applyApp();

  console.log(await setAppFacadeKey({ workspace: ws, customAppId: currentWorkspace.workspaceCustomApplication.id, adminKey }));
  console.log(await ensurePlaceholderSettings(adminKey));
  console.log(await deleteRetiredViews(adminKey));
  // Workflows refuse API keys: these calls need the admin signed in.
  const adminToken = await adminAccessToken({ email: ws.TWENTY_ADMIN_EMAIL, password: ws.TWENTY_ADMIN_PASSWORD });
  console.log(await deleteRetiredWorkflows({ userToken: adminToken, adminKey }));
  console.log(await applyBranding(adminToken));

  if (ws.TWENTY_INTEGRATION_API_KEY && (await apiKeyWorks(ws.TWENTY_INTEGRATION_API_KEY))) {
    console.log('Integration API key already present and working.');
  } else {
    const key = await createApiKeyForRole({ name: 'api-facade', roleLabel: 'Integration', token: adminToken });
    setWorkspaceEnv('TWENTY_INTEGRATION_API_KEY', key);
    console.log('Created the Integration API key for the facade (compose/workspace.env).');
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
