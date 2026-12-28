// The workspace's name and logo (docs/design/phase-1a-ui.md section 7), which an App cannot set.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gql, repoRoot } from './twenty.mjs';

export const WORKSPACE_NAME = 'FinCRM';
const LOGO = 'fincrm-mark.png';

async function uploadLogo(token) {
  const file = readFileSync(join(repoRoot, 'assets', 'brand', LOGO));
  const { createFileUpload: upload } = await gql(
    'createFileUpload (logo)',
    'mutation($name:String!,$size:Float!){ createFileUpload(filename:$name, size:$size, fileFolder:CorePicture){ fileId uploadUrl contentType } }',
    { name: LOGO, size: file.length },
    token,
  );
  const res = await fetch(upload.uploadUrl, { method: 'PUT', headers: { 'content-type': upload.contentType }, body: file });
  if (!res.ok) throw new Error(`Uploading the logo failed: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  await gql('completeWorkspaceLogoUpload', 'mutation($id:String!){ completeWorkspaceLogoUpload(fileId:$id){ id } }', { id: upload.fileId }, token);
}

/** Names the workspace and gives it the mark as its logo. A logo already there is kept, whoever set it. */
export async function applyBranding(token) {
  const { currentWorkspace } = await gql('currentWorkspace', '{ currentWorkspace { displayName logo } }', {}, token);
  const done = [];
  if (currentWorkspace.displayName !== WORKSPACE_NAME) {
    await gql('updateWorkspace (name)', 'mutation($name:String!){ updateWorkspace(data:{ displayName:$name }){ id } }', { name: WORKSPACE_NAME }, token);
    done.push('named');
  }
  if (!currentWorkspace.logo) {
    await uploadLogo(token);
    done.push('logo set');
  }
  return done.length ? `Workspace ${WORKSPACE_NAME}: ${done.join(', ')}.` : `Workspace already named ${WORKSPACE_NAME}, with a logo.`;
}
