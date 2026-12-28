// Loads the generated history (history.mjs, Phase 1b spec 7) into Twenty with the Admin key: the
// times are read-only for staff and no front door takes a record from last month. The people and
// accounts it names came through the pipeline, so run the rest of the seed first.
//
// Repeatable: every record has a fixed id, and only the missing ones are created. Its dates stay those
// of the first load, whatever day it runs again.
import { readWorkspaceEnv, records } from '../lib/twenty.mjs';
import { calendarFromRecord } from '../../twenty-app/src/logic/working-hours.ts';
import { urgentKey } from '../../twenty-app/src/logic/work-orders.ts';
import { CASE_TYPE_LABELS, OUTCOME_LABELS, WORK_TYPE_LABELS } from '../../twenty-app/src/logic/labels.ts';
import { generateSeed } from './generate.mjs';
import { generateHistory, idOf } from './history.mjs';

const BATCH = 50;
const LOOKUP = 100;
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
const nodes = (connection) => connection.edges.map((e) => e.node);
const localTime = (iso) =>
  new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));

async function readSettings(key) {
  const d = await records(
    'read the settings',
    `{ workingCalendars(first: 1, orderBy: [{ createdAt: AscNullsLast }]) { edges { node { timeZone ${DAYS.map((day) => `${day}Start ${day}End`).join(' ')} } } }
       holidays(first: 200) { edges { node { date } } }
       deadlinePolicies(first: 200) { edges { node { appliesTo source caseType workingHours } } }
       serviceSettings(first: 1, orderBy: [{ createdAt: AscNullsLast }]) { edges { node { workOrderHours urgentHours } } }
       teams(first: 200) { edges { node { id name } } }
       workspaceMembers(first: 200) { edges { node { id userEmail } } } }`,
    {},
    key,
  );
  const [calendar] = nodes(d.workingCalendars);
  const [service] = nodes(d.serviceSettings);
  if (!calendar || !service) throw new Error('No Working calendar or Service setting: run `make apply` first');
  const policies = nodes(d.deadlinePolicies);
  const hoursOf = (appliesTo, field) => Object.fromEntries(policies.filter((p) => p.appliesTo === appliesTo).map((p) => [p[field], p.workingHours]));
  return {
    settings: {
      calendar: calendarFromRecord(calendar),
      holidays: new Set(nodes(d.holidays).map((h) => h.date.slice(0, 10))),
      leadHours: hoursOf('LEAD_SOURCE', 'source'),
      caseHours: hoursOf('CASE_TYPE', 'caseType'),
      workOrderHours: service.workOrderHours,
      urgentHours: service.urgentHours,
    },
    members: new Map(nodes(d.workspaceMembers).map((m) => [m.userEmail, m.id])),
    teams: new Map(nodes(d.teams).map((t) => [t.name, t.id])),
  };
}

/** The records of `plural` whose `field` is one of `values`, as a Map from it to the id. */
async function idsBy(plural, field, values, key) {
  const found = new Map();
  await Promise.all(
    chunks([...new Set(values)], LOOKUP).map(async (some) => {
      const type = field === 'id' ? 'UUID' : 'String';
      const d = await records(`find ${plural}`, `query($v: [${type}]) { ${plural}(filter: { ${field}: { in: $v } }, first: ${LOOKUP}) { edges { node { id ${field === 'id' ? '' : field} } } } }`, { v: some }, key);
      for (const node of nodes(d[plural])) found.set(node[field], node.id);
    }),
  );
  return found;
}

async function createMissing(plural, singular, all, key) {
  const there = await idsBy(plural, 'id', all.map((r) => r.id), key);
  const missing = all.filter((r) => !there.has(r.id));
  const [name, type] = [`create${plural[0].toUpperCase()}${plural.slice(1)}`, `${singular[0].toUpperCase()}${singular.slice(1)}CreateInput`];
  // One batch at a time: each record also starts the App's own functions.
  for (const batch of chunks(missing, BATCH)) await records(name, `mutation($data: [${type}!]!) { ${name}(data: $data) { id } }`, { data: batch }, key);
  return missing.length;
}

export async function loadHistory({ seed, businessDate }) {
  const key = readWorkspaceEnv()?.TWENTY_ADMIN_API_KEY;
  if (!key) throw new Error('compose/workspace.env is missing: run `make setup` first');

  // The first load's date is kept on its deals (requestHash, which only the facade's callers use).
  const earlier = await records('find the history', 'query($id: UUID) { opportunities(filter: { id: { eq: $id } }) { edges { node { requestHash } } } }', { id: idOf('seed-history-deal-0001') }, key);
  const from = nodes(earlier.opportunities)[0]?.requestHash?.replace('seed-history ', '') || businessDate;
  const { settings, members, teams } = await readSettings(key);
  const history = generateHistory({ seed, data: generateSeed({ seed, businessDate: from }), settings });

  const people = await idsBy('people', 'externalId', [...history.opportunities, ...history.cases].map((r) => r.customer), key);
  const accounts = await idsBy('financialAccounts', 'accountNo', history.opportunities.flatMap((d) => d.accountNo ?? []), key);
  const must = (map, name) => {
    if (!map.has(name)) throw new Error(`The history needs ${name}, which is not in the CRM: run the whole of \`make seed\``);
    return map.get(name);
  };

  const created = {
    deals: await createMissing('opportunities', 'opportunity', history.opportunities.map(({ customer, owner, amount, accountNo, ...d }) => ({
      ...d, requestHash: `seed-history ${from}`, pointOfContactId: must(people, customer), ownerId: must(members, owner), amount: { amountMicros: amount * 1_000_000, currencyCode: 'VND' },
      ...(accountNo ? { financialAccountId: must(accounts, accountNo) } : {}),
    })), key),
    'Contact attempts': await createMissing('contactAttempts', 'contactAttempt', history.contactAttempts.map(({ deal, agent, ...a }) => ({
      ...a, name: `${OUTCOME_LABELS[a.outcome]} · ${localTime(a.attemptedAt)}`, opportunityId: idOf(deal), agentId: must(members, agent),
    })), key),
    'closed Cases': await createMissing('cases', 'case', history.cases.map(({ customer, owner, ...c }) => ({
      ...c, subject: c.subject || CASE_TYPE_LABELS[c.caseType], personId: must(people, customer), ownerId: must(members, owner),
    })), key),
    'Work orders': await createMissing('workOrders', 'workOrder', history.workOrders.map(({ case: caseId, team, owner, subject, ...w }) => ({
      ...w, name: `${WORK_TYPE_LABELS[w.workType]}: ${subject}`, requestKey: w.urgent ? urgentKey(caseId) : `seed-history:${w.id}`, caseId, teamId: must(teams, team), ownerId: must(members, owner),
    })), key),
  };
  return `History for the reports, to ${from}: ${Object.entries(created).map(([what, n]) => `${n} ${what}`).join(', ')} created.`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  loadHistory({ seed: Number(process.env.SEED ?? '2026'), businessDate: process.env.SEED_BUSINESS_DATE ?? new Date(Date.now() - 17 * 3_600_000).toISOString().slice(0, 10) })
    .then((message) => console.log(message))
    .catch((error) => {
      console.error(error.message);
      process.exit(1);
    });
}
