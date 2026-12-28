#!/usr/bin/env node
// First-run setup for a fresh Twenty instance, with no browser:
//   1. create the admin user
//   2. create and activate the "FinCRM" workspace
//   3. create an Admin API key
//   4. delete Twenty's demo records (People, Companies, Opportunities), so views show only our data
// and write the results to compose/workspace.env (gitignored, mode 600).
//
// Safe to re-run: if compose/workspace.env exists and its API key still works, it only deletes any
// demo records left (say, by a run that failed after writing the file).
// If a run fails part-way (after the user is created), it cannot resume: run `make reset` and retry.
// Uses only Twenty's public GraphQL auth API (the same calls the sign-up screens make).

import { writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import {
  accessTokenFromLoginToken,
  apiKeyWorks,
  clearDemoRecords,
  createApiKeyForRole,
  gql,
  readWorkspaceEnv,
  serverUrl,
  workspaceEnvPath,
} from './lib/twenty.mjs';
import { WORKSPACE_NAME } from './lib/branding.mjs';

const tokenOf = (result) => result.tokens.accessOrWorkspaceAgnosticToken.token;

async function main() {
  const existing = readWorkspaceEnv();
  if (existing) {
    if (existing.TWENTY_ADMIN_API_KEY && (await apiKeyWorks(existing.TWENTY_ADMIN_API_KEY))) {
      const demoRecords = await clearDemoRecords(existing.TWENTY_ADMIN_API_KEY);
      console.log(`Workspace already bootstrapped (compose/workspace.env works)${demoRecords ? `; removed ${demoRecords} demo records` : ''}.`);
      return;
    }
    throw new Error(
      'compose/workspace.env exists but its API key does not work. If the stack was reset, delete that file and run again.',
    );
  }

  const email = process.env.TWENTY_ADMIN_EMAIL ?? 'admin@crm.test';
  const password = `A1!${randomBytes(18).toString('base64url')}`;

  const credentials = { email, password };
  await gql('signUp', 'mutation($email:String!,$password:String!){ signUp(email:$email, password:$password){ availableWorkspaces { availableWorkspacesForSignIn { id } } } }', credentials);

  const { signIn } = await gql('signIn', 'mutation($email:String!,$password:String!){ signIn(email:$email, password:$password){ tokens { accessOrWorkspaceAgnosticToken { token } } } }', credentials);

  const { signUpInNewWorkspace } = await gql(
    'signUpInNewWorkspace',
    'mutation($displayName:String){ signUpInNewWorkspace(input:{displayName:$displayName}){ loginToken { token } workspace { id } } }',
    { displayName: WORKSPACE_NAME },
    tokenOf(signIn),
  );
  const workspaceId = signUpInNewWorkspace.workspace.id;

  const accessToken = await accessTokenFromLoginToken(signUpInNewWorkspace.loginToken.token);

  await gql('activateWorkspace', 'mutation($displayName:String!){ activateWorkspace(data:{displayName:$displayName}){ id } }', { displayName: WORKSPACE_NAME }, accessToken);

  // Twenty holds everyone on "Invite your team" at first sign-in until someone who may invite people
  // passes that page: Skip sends this same empty request, which it refuses to staff. Without this,
  // staff who sign in before an admin does cannot get into the CRM.
  await gql('skip the invite-team page', 'mutation { sendInvitations(emails: []) { success } }', {}, accessToken);

  const adminApiKey = await createApiKeyForRole({ name: 'admin-bootstrap', roleLabel: 'Admin', token: accessToken });

  writeFileSync(
    workspaceEnvPath,
    [
      '# Written by scripts/bootstrap-workspace.mjs and scripts/apply.mjs. Local secrets: never commit.',
      `TWENTY_URL=${serverUrl}`,
      `TWENTY_WORKSPACE_ID=${workspaceId}`,
      `TWENTY_ADMIN_EMAIL=${email}`,
      `TWENTY_ADMIN_PASSWORD=${password}`,
      `TWENTY_ADMIN_API_KEY=${adminApiKey}`,
      '',
    ].join('\n'),
    { mode: 0o600 },
  );
  const demoRecords = await clearDemoRecords(adminApiKey);
  console.log(`Workspace "${WORKSPACE_NAME}" ready (${workspaceId}). Admin: ${email}. Credentials in compose/workspace.env. Removed ${demoRecords} demo records.`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
