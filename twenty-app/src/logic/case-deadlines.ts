// Case deadlines (Phase 1a spec 5.7, CS-32, CS-34): what the scheduled scan does to an open Case.
// Pure; functions/case-deadlines.ts reads the Cases and works out each one's warn-at time.

export type CaseClock = {
  status: string;
  /** The Case deadline, set when it was created. */
  dueAt: string | null;
  /** When the owner is warned: the policy's warn-at percentage of the Case's working time. */
  warnAt: Date | null;
  warned: boolean;
  overdue: boolean;
};

/** "overdue" at the deadline, "warn" past the warn-at time; nothing for a closed or paused Case, or one already told. */
export function caseAlert(c: CaseClock, now: Date): 'warn' | 'overdue' | undefined {
  if (c.status === 'CLOSED' || c.status === 'WAITING_ON_CUSTOMER' || !c.dueAt || c.overdue) return undefined;
  if (now.getTime() >= Date.parse(c.dueAt)) return 'overdue';
  if (!c.warned && c.warnAt && now >= c.warnAt) return 'warn';
  return undefined;
}

/**
 * The working hours after the clock's start at which the owner is warned, or null when the policy sets
 * no warning. `caseHours` runs from the start to the deadline, `pausedHours` of it paused: the
 * percentage is of the time the Case is worked, and the pauses come on top.
 */
export function warnAfterHours(caseHours: number, warnAtPercent: number | null, pausedHours = 0): number | null {
  return warnAtPercent ? ((caseHours - pausedHours) * warnAtPercent) / 100 + pausedHours : null;
}
