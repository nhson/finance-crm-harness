// Some tests run the App's scheduled scans by hand. A scan reads a record, adds its Task, then marks
// the record, so two runs at the same moment add the Task twice. The schedule never overlaps itself
// (every 5 minutes, each run stopped after 4), but a run started by hand can meet a scheduled one.
//
// Twenty starts a scheduled scan only within the minute after its time: usually in the first second,
// later when a job of its own holds up the queue (its hourly catalogue sync, and its first start),
// and not at all once that minute is over. So the rest of the 5 minutes is free of them.
const EVERY = 5 * 60_000;
/** The minute a scan may start in, and 10 seconds for one started at its end to finish. */
const BUSY = 70_000;

/** How long to wait, from `now`, for `needMs` with no scheduled scan in it. */
export function waitForRoom(now: number, needMs: number): number {
  if (needMs > EVERY - BUSY) throw new Error(`No ${needMs} ms are free between two scheduled scans`);
  const past = now % EVERY;
  if (past < BUSY) return BUSY - past;
  return past + needMs <= EVERY ? 0 : EVERY - past + BUSY;
}

/** For a beforeEach: waits until the test has `needMs` to itself. Give the hook SCHEDULE_HOOK_TIMEOUT. */
export const clearOfSchedule = (needMs: number) => new Promise<void>((done) => setTimeout(done, waitForRoom(Date.now(), needMs)));
export const SCHEDULE_HOOK_TIMEOUT = EVERY;
