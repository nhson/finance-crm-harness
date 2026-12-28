// The role check (acceptance A5, issue #11): one signed-in test user per role tries every action in
// docs/role-check.md, whose tables are the expected results, through the API Twenty's screens use.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inject } from 'vitest';
import { createTestUser, removeTestUsers, signInAsAdmin, type TestUser, twentyGraphql } from './twenty-users.js';

const ROLE_CHECK = readFileSync(join(import.meta.dirname, '..', '..', '..', 'docs', 'role-check.md'), 'utf8');

/** The table rows after a `<!-- role-check:name -->` marker, as arrays of cells. */
function table(name: string): string[][] {
  const lines = ROLE_CHECK.split(`<!-- role-check:${name} -->`)[1]!.trim().split('\n');
  const rows: string[][] = [];
  for (const line of lines.slice(2)) {
    if (!line.startsWith('|')) break;
    rows.push(line.split('|').slice(1, -1).map((cell) => cell.trim()));
  }
  return rows;
}

type Action = 'Read' | 'Create' | 'Update' | 'Delete';
const ACTIONS: Action[] = ['Read', 'Create', 'Update', 'Delete'];
const allowed = (cell: string) => {
  if (cell !== 'yes' && cell !== 'no') throw new Error(`docs/role-check.md: expected yes or no, found "${cell}"`);
  return cell === 'yes';
};

const RECORDS = table('records').map(([role, object, ...cells]) => ({
  role: role!,
  object: object!,
  expected: Object.fromEntries(ACTIONS.map((action, i) => [action, allowed(cells[i]!)])) as Record<Action, boolean>,
}));
const SETTINGS = table('settings').map(([role, cell]) => ({ role: role!, allowed: allowed(cell!) }));
const MEMBERS = table('members').map(([role, cell]) => ({ role: role!, allowed: allowed(cell!) }));
const EXPORTS = table('export').map(([role, cell]) => ({ role: role!, allowed: allowed(cell!) }));
const ROLES = [...new Set(RECORDS.map((r) => r.role))];

// How each object is written to, through Twenty's GraphQL API. Fixtures are made by the admin key.
const asAdmin = (query: string, variables: Record<string, unknown> = {}) =>
  twentyGraphql('graphql', inject('twenty').adminKey, query, variables);

async function adminCreate(singular: string, data: Record<string, unknown>): Promise<string> {
  const { data: result, errors } = await asAdmin(`mutation($data:${singular}CreateInput!){ create${singular}(data:$data){ id } }`, { data });
  if (errors?.length) throw new Error(`create${singular} as admin: ${errors[0]!.message}`);
  return result[`create${singular}`].id;
}

// Twenty's answer when a role lacks a permission. Checked by code, so a refusal for any other
// reason (a malformed query, a bad value) fails the check instead of passing it.
const PERMISSION_DENIED = 'FORBIDDEN';

// The settings objects (Phase 1a spec 4.1). Rules made here are inactive and every record is named
// "Role check…", so routing never picks one up, and afterAll deletes them all.
function settingsObject(singular: string, plural: string, extra: Record<string, unknown> = {}, label = 'name') {
  return {
    plural,
    singular,
    newData: () => ({ [label]: ROLE_CHECK_NAME, ...extra }),
    change: { [label]: `${ROLE_CHECK_NAME}, changed` },
    label,
  };
}
const ROLE_CHECK_NAME = 'Role check';
const SETTINGS_OBJECTS = {
  Team: settingsObject('Team', 'teams', { kind: 'SALES' }),
  'Team membership': settingsObject('TeamMembership', 'teamMemberships', { available: false }),
  'Routing rule': settingsObject('RoutingRule', 'routingRules', { active: false }),
  'Case routing': settingsObject('CaseRouting', 'caseRoutings', { active: false }),
  'Deadline policy': settingsObject('DeadlinePolicy', 'deadlinePolicies', { appliesTo: 'LEAD_SOURCE', workingHours: 1 }),
  'Working calendar': settingsObject('WorkingCalendar', 'workingCalendars'),
  Holiday: settingsObject('Holiday', 'holidays', { date: '2099-01-01' }),
  'Checklist template': settingsObject('ChecklistTemplate', 'checklistTemplates', { productType: 'LOAN', required: false }, 'document'),
  'Sales setting': settingsObject('SalesSetting', 'salesSettings'),
  'Service setting': settingsObject('ServiceSetting', 'serviceSettings'),
};

/** Deletes every settings record the role check made, soft-deleted ones included. */
async function removeSettingsRecords() {
  for (const { plural, label } of Object.values(SETTINGS_OBJECTS)) {
    const mutation = `destroy${plural[0]!.toUpperCase()}${plural.slice(1)}`;
    for (const deleted of [false, true]) {
      const filter = `{ ${label}: { like: "${ROLE_CHECK_NAME}%" }${deleted ? ', deletedAt: { is: NOT_NULL }' : ''} }`;
      const { errors } = await asAdmin(`mutation { ${mutation}(filter: ${filter}) { id } }`);
      if (errors?.length) throw new Error(`${mutation}: ${errors[0]!.message}`);
    }
  }
}

let holderId: string;
const OBJECTS: Record<string, { plural: string; singular: string; newData: () => Record<string, unknown>; change: Record<string, unknown> }> = {
  Person: {
    plural: 'people',
    singular: 'Person',
    newData: () => ({ name: { firstName: 'Role', lastName: 'Check' } }),
    change: { jobTitle: 'Checked' },
  },
  Opportunity: {
    plural: 'opportunities',
    singular: 'Opportunity',
    newData: () => ({ name: 'Role check' }),
    change: { name: 'Role check, changed' },
  },
  'Financial Account': {
    plural: 'financialAccounts',
    singular: 'FinancialAccount',
    newData: () => ({ accountNo: `RC-${randomUUID().slice(0, 12)}`, holderId }),
    // The one most worth refusing: a balance (spec 3: only Admin edits Financial Accounts).
    change: { outstandingBalance: { amountMicros: '1000000', currencyCode: 'VND' } },
  },
  Case: {
    plural: 'cases',
    singular: 'Case',
    newData: () => ({ subject: 'Role check', caseType: 'ENQUIRY', personId: holderId }),
    change: { subject: 'Role check, changed' },
  },
  Note: { plural: 'notes', singular: 'Note', newData: () => ({ title: 'Role check' }), change: { title: 'Role check, changed' } },
  Task: { plural: 'tasks', singular: 'Task', newData: () => ({ title: 'Role check' }), change: { title: 'Role check, changed' } },
  Company: { plural: 'companies', singular: 'Company', newData: () => ({ name: 'Role check' }), change: { name: 'Role check, changed' } },
  ...SETTINGS_OBJECTS,
  'Contact attempt': {
    plural: 'contactAttempts',
    singular: 'ContactAttempt',
    newData: () => ({ name: 'Role check', outcome: 'NO_ANSWER' }),
    change: { note: 'Role check, changed' },
  },
  'Checklist item': {
    plural: 'checklistItems',
    singular: 'ChecklistItem',
    newData: () => ({ document: 'Role check', required: false }),
    change: { received: true },
  },
  // On no Case, so routing it changes nothing else.
  'Work order': { plural: 'workOrders', singular: 'WorkOrder', newData: () => ({ name: 'Role check' }), change: { description: 'Role check, changed' } },
  // Status empty: no run takes it.
  'Lead import': { plural: 'leadImports', singular: 'LeadImport', newData: () => ({ fileName: 'Role check' }), change: { fileName: 'Role check, changed' } },
  'Lead import batch': { plural: 'leadImportBatches', singular: 'LeadImportBatch', newData: () => ({ name: 'Role check', done: true }), change: { name: 'Role check, changed' } },
};

type Errors = { message: string; extensions?: { code?: string } }[];

async function attempt(user: TestUser, object: string, action: Action): Promise<{ ok: boolean; errors?: Errors }> {
  const o = OBJECTS[object]!;
  const run = (query: string, variables: Record<string, unknown> = {}) => twentyGraphql('graphql', user.token, query, variables);
  let answer;
  if (action === 'Read') {
    answer = await run(`{ ${o.plural}(first: 1) { edges { node { id } } } }`);
  } else if (action === 'Create') {
    answer = await run(`mutation($data:${o.singular}CreateInput!){ create${o.singular}(data:$data){ id } }`, { data: o.newData() });
  } else {
    const id = await adminCreate(o.singular, o.newData());
    const fields = Object.keys(o.change).map((f) => (f === 'outstandingBalance' ? `${f} { amountMicros }` : f)).join(' ');
    const read = async () => {
      const stored = await asAdmin(`query($id:UUID!){ ${o.plural}(filter:{ id: { eq: $id } }){ edges { node { id deletedAt ${fields} } } } }`, { id });
      return stored.data[o.plural].edges[0]?.node;
    };
    const before = await read();
    answer =
      action === 'Update'
        ? await run(`mutation($id:UUID!,$data:${o.singular}UpdateInput!){ update${o.singular}(id:$id, data:$data){ id } }`, { id, data: o.change })
        : await run(`mutation($id:UUID!){ delete${o.singular}(id:$id){ id } }`, { id });
    // A refused write must leave the record as it was: still there, unchanged.
    if (answer.errors?.length) expect(await read(), `${object} ${id} should be as it was`).toEqual(before);
  }
  return { ok: !answer.errors?.length && answer.data != null, errors: answer.errors };
}

const refusedForPermission = (errors: { message: string; extensions?: { code?: string } }[] | undefined) => {
  expect(errors?.[0]?.extensions?.code, errors?.[0]?.message).toBe(PERMISSION_DENIED);
}

let adminToken: string;
const users = new Map<string, TestUser>();

beforeAll(async () => {
  adminToken = await signInAsAdmin();
  await removeTestUsers(adminToken);
  holderId = await adminCreate('Person', { name: { firstName: 'Role check', lastName: 'Holder' } });
  for (const role of ROLES) {
    if (role === 'Admin') {
      users.set(role, { role, token: adminToken });
    } else {
      users.set(role, await createTestUser(adminToken, role));
    }
  }
}, 120_000);

afterAll(async () => {
  if (adminToken) await removeTestUsers(adminToken);
  await removeSettingsRecords();
});

describe('role check (docs/role-check.md)', () => {
  it('covers every role and object of the role table', () => {
    expect(ROLES).toEqual(['Admin', 'Manager', 'Sales', 'Service', 'Member']);
    for (const role of ROLES) {
      expect(RECORDS.filter((r) => r.role === role).map((r) => r.object)).toEqual(Object.keys(OBJECTS));
    }
    expect(SETTINGS.map((s) => s.role)).toEqual(ROLES);
    expect(MEMBERS.map((s) => s.role)).toEqual(ROLES);
    expect(EXPORTS.map((s) => s.role)).toEqual(ROLES);
  });

  describe.each(RECORDS)('$role on $object', ({ role, object, expected }) => {
    it.each(ACTIONS)('%s', async (action) => {
      const result = await attempt(users.get(role)!, object, action);

      expect(result.ok, `${role} ${action} ${object}: ${result.errors?.[0]?.message ?? 'allowed'}`).toBe(expected[action]);
      if (!expected[action]) refusedForPermission(result.errors);
    });
  });

  it.each(Object.entries(SETTINGS_OBJECTS))('the Integration key cannot read %s', async (_, { plural }) => {
    const answer = await twentyGraphql('graphql', inject('twenty').integrationKey, `{ ${plural}(first: 1) { edges { node { id } } } }`);

    refusedForPermission(answer.errors);
  });

  it.each(SETTINGS)('$role changing a workspace setting', async ({ role, allowed: expected }) => {
    const user = users.get(role)!;
    const current = await twentyGraphql('metadata', adminToken, '{ currentWorkspace { displayName } }');
    const displayName = current.data.currentWorkspace.displayName;

    const answer = await twentyGraphql('metadata', user.token, 'mutation($name:String!){ updateWorkspace(data:{ displayName: $name }){ id } }', { name: displayName });

    expect(!answer.errors?.length, `${role}: ${answer.errors?.[0]?.message ?? 'allowed'}`).toBe(expected);
    if (!expected) refusedForPermission(answer.errors);
  });

  // Of People, which every staff role reads, so only the export itself can be what is refused.
  it.each(EXPORTS)('$role exporting a list to CSV', async ({ role, allowed: expected }) => {
    const { data } = await twentyGraphql('metadata', adminToken, '{ objects(paging: { first: 100 }) { edges { node { id nameSingular fieldsList { id name } } } } }');
    const person = data.objects.edges.map((e: any) => e.node).find((o: any) => o.nameSingular === 'person');
    // Twenty's screens export through this subscription, answered as an event stream that ends by itself.
    const res = await fetch(`${inject('twenty').url}/metadata`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'text/event-stream', authorization: `Bearer ${users.get(role)!.token}` },
      body: JSON.stringify({
        query: 'subscription($input: CreateRecordExportInput!) { exportRecords(input: $input) { progress downloadPath } }',
        variables: { input: { objectMetadataId: person.id, fieldMetadataIds: [person.fieldsList.find((f: any) => f.name === 'jobTitle').id], filter: { id: { eq: holderId } } } },
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const events = [...(await res.text()).matchAll(/^data: (\{.*\})$/gm)].map((m) => JSON.parse(m[1]!));

    expect(events.some((e) => e.data?.exportRecords?.downloadPath), `${role}: ${JSON.stringify(events).slice(0, 300)}`).toBe(expected);
    if (!expected) refusedForPermission(events.find((e) => e.errors)?.errors);
  }, 40_000);

  it.each(MEMBERS)("$role changing another member's details", async ({ role, allowed: expected }) => {
    // The other member: the bootstrap admin, or for the Admin row, a test user.
    const others = await asAdmin('{ workspaceMembers { edges { node { id userEmail locale } } } }');
    const members = others.data.workspaceMembers.edges.map((e: any) => e.node);
    const adminEmail = inject('twentyAdmin').email;
    const other = members.find((m: any) => (role === 'Admin' ? m.userEmail !== adminEmail : m.userEmail === adminEmail));

    const answer = await twentyGraphql('graphql', users.get(role)!.token, 'mutation($id:UUID!,$locale:String){ updateWorkspaceMember(id:$id, data:{ locale: $locale }){ id } }', { id: other.id, locale: other.locale });

    expect(!answer.errors?.length, `${role}: ${answer.errors?.[0]?.message ?? 'allowed'}`).toBe(expected);
    if (!expected) refusedForPermission(answer.errors);
  });
});
