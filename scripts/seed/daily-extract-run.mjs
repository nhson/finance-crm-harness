// Runs the daily_extract DAG for one business date through Airflow's API and waits for it to succeed.
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Calls `check` every `everyMs` until it returns a value, which it then returns; throws on timeout. */
export async function pollUntil(check, { everyMs, timeoutMs, timeoutMessage }) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const done = await check();
    if (done !== undefined) return done;
    if (Date.now() > deadline) throw new Error(timeoutMessage());
    await sleep(everyMs);
  }
}

export async function runDailyExtract({ airflow, headers, businessDate, everyMs = 3_000, timeoutMs }) {
  const dagRuns = `${airflow}/api/v2/dags/daily_extract/dagRuns`;
  let runId;
  let state = 'queued';
  /** Reads the run until `check` returns a value for it, which it then returns. */
  const waitForRun = (check) =>
    pollUntil(
      async () => {
        const res = await fetch(`${dagRuns}/${encodeURIComponent(runId)}`, { headers });
        if (!res.ok) throw new Error(`Reading daily_extract run ${runId} failed: HTTP ${res.status}`);
        const run = await res.json();
        state = run.state;
        return check(run);
      },
      {
        everyMs,
        timeoutMs,
        timeoutMessage: () => `daily_extract run ${runId} still ${state} after ${timeoutMs / 60_000} minutes`,
      },
    );

  // The run for business date D is the one whose logical date is D (etl-design section 4). Airflow
  // keeps one run per logical date: if the schedule already made it (and found no extract), clear
  // it so it runs again, as an operator would; otherwise trigger it.
  const logicalDate = new Date(`${businessDate}T05:00:00+07:00`).toISOString();
  const existing = await fetch(`${dagRuns}?logical_date_gte=${logicalDate}&logical_date_lte=${logicalDate}`, { headers });
  if (!existing.ok) throw new Error(`Reading daily_extract runs failed: HTTP ${existing.status}`);
  let earlier = (await existing.json()).dag_runs?.[0];
  runId = earlier?.dag_run_id;
  if (runId) {
    // Airflow starts an overdue run by itself as soon as it is up. Clearing a run that is still
    // going keeps its start_date, so the wait below would never see it start: let it finish first.
    earlier = await waitForRun((run) => (run.state === 'success' || run.state === 'failed' ? run : undefined));
    const clear = await fetch(`${dagRuns}/${encodeURIComponent(runId)}/clear`, { method: 'POST', headers, body: JSON.stringify({ dry_run: false }) });
    if (!clear.ok) throw new Error(`Clearing daily_extract run ${runId} failed: HTTP ${clear.status} ${await clear.text()}`);
  } else {
    runId = `seed__${businessDate}`;
    const trigger = await fetch(dagRuns, {
      method: 'POST',
      headers,
      body: JSON.stringify({ dag_run_id: runId, logical_date: logicalDate, note: 'make seed' }),
    });
    if (!trigger.ok) throw new Error(`Triggering daily_extract failed: HTTP ${trigger.status} ${await trigger.text()}`);
  }

  // A cleared run keeps its earlier state until the scheduler starts it again: only a run started
  // after the clear counts, so an earlier "success" is never read as this one's.
  await waitForRun((run) => {
    if (earlier && run.start_date === earlier.start_date) return undefined;
    if (run.state === 'success') return run;
    if (run.state === 'failed') throw new Error(`daily_extract run ${runId} failed: see the Airflow UI and pipeline/data/out/`);
    return undefined;
  });
}
