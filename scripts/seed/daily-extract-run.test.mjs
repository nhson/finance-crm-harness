import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { runDailyExtract } from './daily-extract-run.mjs';

// A stand-in for Airflow with one run. Each read of the run moves it on: queued, running, success.
// As in Airflow, clearing a finished run gives it a new start_date when it starts again, and
// clearing a run that is still going keeps the start_date it has.
async function withAirflow(initial, check) {
  let run = initial && { dag_run_id: 'scheduled__1', start_date: 'first', ...initial };
  const calls = [];
  const advance = () => {
    if (run.state === 'running') run = { ...run, state: run.endsAs ?? 'success', endsAs: undefined };
    else if (run.state === 'queued') run = { ...run, state: 'running', start_date: run.keepStart ? run.start_date : 'second' };
  };
  const server = createServer((req, res) => {
    const reply = (body) => res.setHeader('content-type', 'application/json').end(JSON.stringify(body));
    if (req.method === 'POST' && req.url.endsWith('/clear')) {
      calls.push(`clear while ${run.state}`);
      run = { ...run, keepStart: run.state === 'running', state: 'queued', endsAs: undefined };
      return reply({});
    }
    if (req.method === 'POST') {
      calls.push('trigger');
      run = { dag_run_id: 'seed__2026-12-22', state: 'queued', start_date: null };
      return reply(run);
    }
    if (req.url.includes('logical_date_gte')) return reply({ dag_runs: run ? [run] : [] });
    advance();
    return reply(run);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    await check(
      () =>
        runDailyExtract({
          airflow: `http://127.0.0.1:${server.address().port}`,
          headers: {},
          businessDate: '2026-12-22',
          everyMs: 5,
          timeoutMs: 500,
        }),
      calls,
    );
  } finally {
    server.close();
  }
}

test('triggers a run when the date has none', () =>
  withAirflow(undefined, async (run, calls) => {
    await run();
    assert.deepEqual(calls, ['trigger']);
  }));

test('clears a finished run and waits for it to run again', () =>
  withAirflow({ state: 'failed' }, async (run, calls) => {
    await run();
    assert.deepEqual(calls, ['clear while failed']);
  }));

test('lets a run that is still going finish before clearing it', () =>
  withAirflow({ state: 'running', endsAs: 'failed' }, async (run, calls) => {
    await run();
    assert.deepEqual(calls, ['clear while failed']);
  }));
