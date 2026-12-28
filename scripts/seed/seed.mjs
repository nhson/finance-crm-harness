#!/usr/bin/env node
// Loads the seed (spec section 6, issue #12) into a running stack, through the front doors:
//   0. creates the staff users and their Team memberships (Phase 1a spec 7, staff.mjs), so the
//      Leads and Cases below have someone to be routed to
//   1. writes a Daily Extract (customers and Financial Accounts) to pipeline/data/landing/YYYYMMDD/
//   2. triggers the daily_extract DAG for that business date through Airflow's API, waits, and
//      prints the pipeline's report
//   3. posts the Leads and Cases to the facade, as web forms and the service desk would
//   4. adds three months of worked records for the reports (load-history.mjs), straight into Twenty:
//      no front door takes a call or a closing that happened last month
//
// Repeatable: a fixed random seed, and Idempotency-Keys that make a second run replay (200).
// Needs the CRM stack and Airflow up (`make setup`, `make pipeline-up`); run it as `make seed`.
//
//   SEED_BUSINESS_DATE  YYYY-MM-DD, default yesterday in Vietnam
//   SEED                the random seed, default 2026
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from '../lib/twenty.mjs';
import { pollUntil, runDailyExtract } from './daily-extract-run.mjs';
import { generateSeed } from './generate.mjs';
import { loadHistory } from './load-history.mjs';
import { seedStaff } from './staff.mjs';

const CUSTOMER_COLUMNS = ['customer_id', 'full_name', 'phone', 'national_id', 'email', 'date_of_birth', 'province'];
const FINANCIAL_ACCOUNT_COLUMNS = [
  'account_no', 'customer_id', 'product_type', 'product_name', 'status', 'limit_or_principal', 'outstanding_balance',
  'next_due_date', 'days_past_due', 'last_payment_date', 'last_payment_amount', 'opened_date',
];
const PIPELINE_RUN_TIMEOUT_MS = 20 * 60 * 1000;
const CONCURRENCY = 8;
const RETRIES = 8;
const REQUEST_TIMEOUT_MS = 60_000;
// Answers that mean "busy or restarting, try again"; 0 stands for no answer at all.
const RETRYABLE = new Set([0, 502, 503, 504]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const env = (name, fallback) => {
  // Empty counts as not set: the Makefile passes an empty key when compose/.env lacks that caller.
  const value = process.env[name] || fallback;
  if (!value) throw new Error(`${name} is not set: run this as \`make seed\``);
  return value;
};

const facadeUrl = () => env('FACADE_URL', 'http://localhost:3100');
const folderName = (businessDate) => businessDate.replaceAll('-', '');

const yesterdayInVietnam = () => {
  const now = new Date(Date.now() + 7 * 60 * 60 * 1000);
  now.setUTCDate(now.getUTCDate() - 1);
  return now.toISOString().slice(0, 10);
};

// RFC 4180: quote a cell holding a comma, a quote or a line break.
const csvCell = (value) => (/[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
const csv = (columns, rows) => [columns, ...rows.map((row) => columns.map((c) => row[c] ?? ''))].map((r) => r.map(csvCell).join(',')).join('\n') + '\n';

function writeExtract({ businessDate, customers, financialAccounts }) {
  const folder = join(repoRoot, 'pipeline', 'data', 'landing', folderName(businessDate));
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'customers.csv'), csv(CUSTOMER_COLUMNS, customers));
  writeFileSync(join(folder, 'accounts.csv'), csv(FINANCIAL_ACCOUNT_COLUMNS, financialAccounts));
  // Written last: the pipeline waits for the manifest, never for the CSVs.
  const manifest = { businessDate, files: { 'customers.csv': { rows: customers.length }, 'accounts.csv': { rows: financialAccounts.length } } };
  writeFileSync(join(folder, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return folder;
}

async function runPipeline(businessDate) {
  const airflow = env('AIRFLOW_URL', 'http://localhost:3200');
  const { admin: password } = JSON.parse(readFileSync(join(repoRoot, 'pipeline', '.secrets', 'passwords.json'), 'utf8'));
  const auth = await fetch(`${airflow}/auth/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password }),
  });
  if (!auth.ok) throw new Error(`Airflow sign-in failed: HTTP ${auth.status} (is it up? \`make pipeline-up\`)`);
  const headers = { 'content-type': 'application/json', authorization: `Bearer ${(await auth.json()).access_token}` };

  await runDailyExtract({ airflow, headers, businessDate, timeoutMs: PIPELINE_RUN_TIMEOUT_MS });
}

async function postAll(items, send) {
  const results = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < items.length) {
        const item = items[next++];
        results.push({ item, ...(await send(item)) });
      }
    }),
  );
  return results;
}

async function post(path, apiKey, { key: idempotencyKey, body }) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${facadeUrl()}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}`, 'idempotency-key': idempotencyKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }).catch(() => undefined);
    const answer = (await res?.json().catch(() => undefined)) ?? {};
    // Busy, restarting or no answer (status 0, also after a timeout): Twenty or the facade is
    // restarting, or the first request with the key is still running. Retrying is safe
    // (Idempotency-Key); about two minutes covers a restart.
    const status = res?.status ?? 0;
    if (!RETRYABLE.has(status)) return { status, answer, attempts: attempt };
    if (attempt === RETRIES) return { status, answer: { error: { code: status ? 'UPSTREAM_UNAVAILABLE' : 'NO_CONNECTION' } }, attempts: attempt };
    await sleep(Math.min(2_000 * 2 ** (attempt - 1), 30_000));
  }
}

async function waitForFacade() {
  await pollUntil(async () => ((await fetch(`${facadeUrl()}/health`).catch(() => undefined))?.ok ? true : undefined), {
    everyMs: 2_000,
    timeoutMs: 3 * 60 * 1000,
    timeoutMessage: () => 'The facade is not healthy (is Twenty up? `make check`)',
  });
}

// Status 0 (no answer even after the retries) counts as failed.
const succeeded = (result) => result.status >= 200 && result.status < 300;

/**
 * How the pipeline's report and rejects file differ from what was generated: every customer row
 * taken, and exactly the bad Financial Account rows refused. Empty when they match.
 */
function checkReport(report, rejectsCsv, data) {
  const people = report.people ?? {};
  const financialAccounts = report.financialAccounts ?? {};
  // rejects.csv: file,row,key,code,message. Keys (customer IDs, account numbers) hold no commas.
  const rejected = rejectsCsv.trim().split('\n').slice(1).map((line) => line.split(','));
  const rejectedAccountNos = rejected.filter(([file]) => file === 'accounts.csv').map(([, , key]) => key).sort();
  const badAccountNos = data.financialAccounts.filter((row) => row.rejectReason).map((row) => row.account_no).sort();
  return [
    report.outcome !== 'succeeded' && `the run's outcome is ${report.outcome}`,
    people.received !== data.customers.length && `People received ${people.received}, expected ${data.customers.length}`,
    people.rejected !== 0 && `People rejected ${people.rejected}, expected 0`,
    financialAccounts.received !== data.financialAccounts.length &&
      `Financial Accounts received ${financialAccounts.received}, expected ${data.financialAccounts.length}`,
    rejectedAccountNos.join() !== badAccountNos.join() &&
      `rejected Financial Accounts ${rejectedAccountNos.join(' ') || 'none'}, expected ${badAccountNos.join(' ')}`,
  ].filter(Boolean);
}

const tally = (values) => Object.entries(values.reduce((t, v) => ({ ...t, [v]: (t[v] ?? 0) + 1 }), {})).map(([k, n]) => `${n} ${k}`).join(', ');

async function main() {
  const businessDate = env('SEED_BUSINESS_DATE', yesterdayInVietnam());
  const data = generateSeed({ seed: Number(env('SEED', '2026')), businessDate });
  console.log(await seedStaff());

  const folder = writeExtract(data);
  console.log(`Daily Extract for ${businessDate}: ${data.customers.length} customer rows, ${data.financialAccounts.length} Financial Account rows (${folder})`);
  console.log('Running the daily_extract pipeline…');
  await runPipeline(businessDate);
  const out = join(repoRoot, 'pipeline', 'data', 'out', folderName(businessDate));
  const report = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
  const counts = (c) =>
    c ? `${c.received} received: ${c.created} created, ${c.updated} updated, ${c.unchanged} unchanged, ${c.rejected} rejected` : 'missing from the report';
  console.log(`  People: ${counts(report.people)}`);
  console.log(`  Financial Accounts: ${counts(report.financialAccounts)}`);
  console.log(`  Rejected rows, with reasons: ${join(out, 'rejects.csv')}`);
  const reportProblems = checkReport(report, readFileSync(join(out, 'rejects.csv'), 'utf8'), data);

  await waitForFacade();
  const leads = await postAll(data.leads, (lead) => post('/v1/leads', env('WEBFORM_KEY'), lead));
  const lostLeads = leads.filter((l) => !succeeded(l));
  // A new Lead may come back existing: if an earlier attempt created its Person and then failed, the
  // retry finds that Person instead of making a second. That is only accepted when this Lead was
  // retried in this run, or its answer is a replay of an earlier run's (HTTP 200), and the Person is
  // its own (no other Lead has it). Anything else is a matching fault.
  const personsOf = new Map();
  for (const l of leads.filter(succeeded)) personsOf.set(l.answer.personId, (personsOf.get(l.answer.personId) ?? 0) + 1);
  const recovered = (l) =>
    l.item.expectedMatch === 'new' &&
    l.answer.match === 'existing' &&
    (l.attempts > 1 || l.status === 200) &&
    personsOf.get(l.answer.personId) === 1;
  const wrongMatch = leads.filter((l) => succeeded(l) && l.answer.match !== l.item.expectedMatch && !recovered(l));
  const recoveredCount = leads.filter((l) => succeeded(l) && recovered(l)).length;
  console.log(`Leads: ${leads.length} sent: ${tally(leads.map((l) => `HTTP ${l.status}`))}; matches: ${tally(leads.filter(succeeded).map((l) => l.answer.match))}`);

  if (recoveredCount) console.log(`  (${recoveredCount} new Leads found the Person an interrupted earlier attempt had created)`);
  const cases = await postAll(data.cases, (c) => post('/v1/cases', env('SERVICE_KEY'), c));
  const lostCases = cases.filter((c) => !succeeded(c));
  console.log(`Cases: ${cases.length} sent: ${tally(cases.map((c) => `HTTP ${c.status}`))}`);

  for (const failed of [...lostLeads, ...lostCases]) console.error(`  ${failed.item.key}: HTTP ${failed.status} ${failed.answer.error?.code ?? ''}`);
  for (const l of wrongMatch) console.error(`  ${l.item.key}: matched ${l.answer.match}, expected ${l.item.expectedMatch}`);
  if (wrongMatch.some((l) => l.item.expectedMatch === 'new' && l.answer.match === 'existing' && l.attempts === 1 && l.status === 201)) {
    console.error('  (A new Lead matched existing on its first try. If an earlier `make seed` was cut off, run it again: it replays.)');
  }
  for (const problem of reportProblems) console.error(`  Pipeline report: ${problem}`);
  console.log(await loadHistory({ seed: Number(env('SEED', '2026')), businessDate }));
  if (lostLeads.length || lostCases.length || wrongMatch.length || reportProblems.length) process.exit(1);
  console.log('Seed loaded. A second run for the same business date replays everything and changes nothing.');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
