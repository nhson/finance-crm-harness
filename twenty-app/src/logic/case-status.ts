// Changing a Case's status (Phase 1b spec 5.5, ADR 0018; CS-33, CS-38, CS-39): the moves allowed, what
// each needs, and what it does to the clock. Pure; functions/case-status.ts reads and writes.
// No imports, so its tests run on Node directly.

export type CaseStatus = 'OPEN' | 'IN_PROGRESS' | 'WAITING_ON_CUSTOMER' | 'WAITING_ON_BACK_OFFICE' | 'CLOSED';

/** The statuses staff may choose from each one. From Closed, "Open" is reopening. */
export const CASE_MOVES: Record<CaseStatus, CaseStatus[]> = {
  OPEN: ['IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'CLOSED'],
  IN_PROGRESS: ['WAITING_ON_CUSTOMER', 'CLOSED'],
  WAITING_ON_CUSTOMER: ['IN_PROGRESS', 'CLOSED'],
  // Set by a Work order and left by itself when the last is finished; by hand only once none is open.
  WAITING_ON_BACK_OFFICE: ['IN_PROGRESS', 'CLOSED'],
  CLOSED: ['OPEN'],
};

export type CloseField = 'resolution' | 'cause' | 'reason';
/** What a move asks for: a resolution and a cause to close, a reason to reopen. */
export const neededFor = (from: string, to: string): CloseField[] => (to === 'CLOSED' ? ['resolution', 'cause'] : from === 'CLOSED' ? ['reason'] : []);

export type PausedClock = { dueAt: string | null; pausedAt: string | null; pausedMinutes: number | null };

/** Working-hours arithmetic with the workspace's calendar and Holidays filled in (logic/working-hours.ts). */
export type WorkingTime = { add: (start: Date, hours: number) => Date; between: (start: Date, end: Date) => number };

/**
 * The clock when a paused Case is taken up again at `now`: the deadline moves later by the working
 * time paused, so nights, weekends and Holidays are not counted twice.
 */
export function resumeClock(c: PausedClock, now: Date, time: WorkingTime): PausedClock {
  const hours = c.pausedAt ? time.between(new Date(c.pausedAt), now) : 0;
  return {
    // With nothing to add, left exactly as it was: adding 0 hours to a closing time gives the next opening.
    dueAt: c.dueAt && hours > 0 ? time.add(new Date(c.dueAt), hours).toISOString() : c.dueAt,
    pausedAt: null,
    pausedMinutes: (c.pausedMinutes ?? 0) + hours * 60,
  };
}

/** Whether closing at `now` meets the deadline; null when there is none. */
export const inTime = (dueAt: string | null, now: Date): boolean | null => (dueAt ? now.getTime() <= Date.parse(dueAt) : null);
