// Runs once before the e2e suite, against the stack `make setup` started:
//   1. read the callers' keys and the admin key from compose/.env and compose/workspace.env
//   2. wait for the facade to report healthy
//   3. empty the business objects in Twenty (demo records, earlier runs), soft-deleted ones included
// and hands the facade URL, the callers' keys and Twenty's admin access to the tests.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TestProject } from 'vitest/node';

const composeDir = join(import.meta.dirname, '..', '..', '..', 'compose');

// Objects the suite owns, in an order that deletes what points at a record before the record:
// Cases point at People and Financial Accounts, which point at People, as Opportunities do.
// Notes, tasks and companies come from the role check; Contact attempts point at Opportunities.
const BUSINESS_OBJECTS = ['notes', 'tasks', 'contactAttempts', 'workOrders', 'cases', 'financialAccounts', 'opportunities', 'leadImportBatches', 'leadImports', 'people', 'companies'];

function readEnvFile(name: string): Record<string, string> {
  const path = join(composeDir, name);
  if (!existsSync(path)) throw new Error(`compose/${name} is missing: run \`make setup\` first`);
  return Object.fromEntries(
    readFileSync(path, 'utf8')
      .split('\n')
      .filter((l) => l.includes('=') && !l.startsWith('#'))
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
  );
}

async function waitForHealthy(facadeUrl: string, timeoutMs: number) {
  const deadline = Date.now() + timeoutMs;
  let last = 'no answer';
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${facadeUrl}/health`);
      if (res.ok) return;
      last = `HTTP ${res.status} ${await res.text()}`;
    } catch (error) {
      last = String(error);
    }
    await new Promise((r) => setTimeout(r, 1_000));
  }
  throw new Error(`The facade at ${facadeUrl} is not healthy (${last}). Run \`make setup\` first.`);
}

async function destroyAll(twentyUrl: string, adminKey: string) {
  for (const object of BUSINESS_OBJECTS) {
    const mutation = `destroy${object[0]!.toUpperCase()}${object.slice(1)}`;
    for (const filter of ['{ id: { is: NOT_NULL } }', '{ deletedAt: { is: NOT_NULL } }']) {
      const res = await fetch(`${twentyUrl}/graphql`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${adminKey}` },
        body: JSON.stringify({ query: `mutation { ${mutation}(filter: ${filter}) { id } }` }),
      });
      const body = (await res.json()) as { errors?: { message: string }[] };
      if (body.errors?.length) throw new Error(`${mutation} failed: ${body.errors[0]!.message}`);
    }
  }
}

export default async function setup(project: TestProject) {
  const env = readEnvFile('.env');
  const workspace = readEnvFile('workspace.env');
  const facadeUrl = process.env.FACADE_URL ?? `http://localhost:${env.FACADE_PORT ?? 3100}`;
  const twentyUrl = workspace.TWENTY_URL ?? 'http://localhost:3000';

  const callers = Object.fromEntries(
    (env.FACADE_API_KEYS ?? '').split(',').map((pair) => pair.split(':') as [string, string]),
  );
  if (!callers.webform || !callers.etl) throw new Error('FACADE_API_KEYS in compose/.env needs webform and etl keys');

  await waitForHealthy(facadeUrl, 60_000);
  await destroyAll(twentyUrl, workspace.TWENTY_ADMIN_API_KEY!);

  project.provide('facadeUrl', facadeUrl);
  project.provide('callerKeys', callers);
  project.provide('twenty', { url: twentyUrl, adminKey: workspace.TWENTY_ADMIN_API_KEY!, integrationKey: workspace.TWENTY_INTEGRATION_API_KEY! });
  project.provide('twentyAdmin', { email: workspace.TWENTY_ADMIN_EMAIL!, password: workspace.TWENTY_ADMIN_PASSWORD! });
}

declare module 'vitest' {
  export interface ProvidedContext {
    facadeUrl: string;
    callerKeys: Record<string, string>;
    // For checking results directly in Twenty, as an admin; and the facade's own Twenty key.
    twenty: { url: string; adminKey: string; integrationKey: string };
    // The admin's sign-in, for what an API key cannot do: assigning roles to test users.
    twentyAdmin: { email: string; password: string };
  }
}
