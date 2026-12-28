// The figures of the Sales and Service reports (Phase 1b spec 5.8, ADR 0021). Pure, no imports, so its tests run
// on Node directly. functions/sales-report.ts and service-report.ts read the records.

const DAY = 86_400_000;
const VIETNAM = 7 * 3_600_000;
export const MAX_DAYS = 366;

/** The day in Vietnam that a moment falls on, YYYY-MM-DD. */
export const vietnamDay = (at: string | number | Date) => new Date(new Date(at).getTime() + VIETNAM).toISOString().slice(0, 10);

const midnight = (day: unknown): number | undefined => {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  const at = Date.parse(`${day}T00:00:00Z`);
  // "2027-02-30" parses to another day, or to none.
  return Number.isNaN(at) || new Date(at).toISOString().slice(0, 10) !== day ? undefined : at - VIETNAM;
};

export type Range = { from: Date; to: Date };

/** From the start of the first day up to, not including, the day after the last; undefined if they are not a period of up to a year. */
export function periodOf(from: unknown, to: unknown): Range | undefined {
  const [start, last] = [midnight(from), midnight(to)];
  if (start === undefined || last === undefined || last < start || last - start >= MAX_DAYS * DAY) return undefined;
  return { from: new Date(start), to: new Date(last + DAY) };
}

/** The period in pieces of at most `days`, to read several at once. */
export function pieces({ from, to }: Range, days = 31): Range[] {
  const all: Range[] = [];
  for (let at = from.getTime(); at < to.getTime(); at += days * DAY) all.push({ from: new Date(at), to: new Date(Math.min(at + days * DAY, to.getTime())) });
  return all;
}

/** A whole percentage, or null of nothing. */
const share = (part: number, whole: number) => (whole ? Math.round((100 * part) / whole) : null);

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return Math.round(sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2);
}

export type ReportDeal = {
  createdAt: string;
  stage: string;
  source: string | null;
  ownerId: string | null;
  leadImportId: string | null;
  inImportPool: boolean | null;
  firstAssignedAt: string | null;
  firstContactAt: string | null;
  firstContactMinutes: number | null;
  firstContactResult: string | null;
  contactedAt: string | null;
  qualifiedAt: string | null;
  applicationAt: string | null;
  approvedAt: string | null;
  fundedAt: string | null;
  lostReason: string | null;
  lostFromStage: string | null;
};

// ---- Funnel (SA-70) ----

const STEPS = [
  ['CONTACTED', 'contactedAt'],
  ['QUALIFIED', 'qualifiedAt'],
  ['APPLICATION', 'applicationAt'],
  ['APPROVED', 'approvedAt'],
  ['FUNDED', 'fundedAt'],
] as const;
const PATH = ['NEW', 'CONTACTED', 'QUALIFIED', 'APPLICATION', 'IN_ASSESSMENT', 'APPROVED', 'FUNDED'];

export type FunnelRow = { stage: string; reached: number; ofPrevious: number | null; ofCreated: number | null };

/** A deal has reached a stage if it has its time or a later one's, or is there or further now. */
export function funnel(deals: ReportDeal[]): FunnelRow[] {
  const rows: FunnelRow[] = [{ stage: 'NEW', reached: deals.length, ofPrevious: null, ofCreated: share(deals.length, deals.length) }];
  STEPS.forEach(([stage], step) => {
    const reached = deals.filter((d) => STEPS.slice(step).some(([, time]) => d[time]) || PATH.indexOf(d.stage) >= PATH.indexOf(stage)).length;
    rows.push({ stage, reached, ofPrevious: share(reached, rows[step]!.reached), ofCreated: share(reached, deals.length) });
  });
  return rows;
}

// ---- Time to first contact, and in the Import pool (SA-71) ----

export type FirstContactRow = { source: string | null; assigned: number; called: number; medianMinutes: number | null; inTime: number; late: number; inTimeShare: number | null };

const firstContactOf = (source: string | null, deals: ReportDeal[]): FirstContactRow => {
  const assigned = deals.filter((d) => d.firstAssignedAt);
  const inTime = assigned.filter((d) => d.firstContactResult === 'IN_TIME').length;
  const late = assigned.filter((d) => d.firstContactResult === 'LATE').length;
  return {
    source,
    assigned: assigned.length,
    called: assigned.filter((d) => d.firstContactAt).length,
    medianMinutes: median(assigned.flatMap((d) => d.firstContactMinutes ?? [])),
    inTime,
    late,
    inTimeShare: share(inTime, inTime + late),
  };
};

/** One row per source, the busiest first, and one for all of them. */
export function firstContact(deals: ReportDeal[]): { total: FirstContactRow; bySource: FirstContactRow[] } {
  const bySource = [...new Set(deals.map((d) => d.source))]
    .map((source) => firstContactOf(source, deals.filter((d) => d.source === source)))
    .filter((r) => r.assigned)
    .sort((a, b) => b.assigned - a.assigned || String(a.source).localeCompare(String(b.source)));
  return { total: firstContactOf(null, deals), bySource };
}

export type PoolFigures = { imported: number; handedOut: number; medianHours: number | null; waiting: number };

/** How long imported Leads waited for an officer, in hours of the clock, nights and weekends included. */
export function importPool(deals: ReportDeal[]): PoolFigures {
  const imported = deals.filter((d) => d.leadImportId);
  const out = imported.filter((d) => d.firstAssignedAt);
  return {
    imported: imported.length,
    handedOut: out.length,
    medianHours: median(out.map((d) => Math.max(0, Date.parse(d.firstAssignedAt!) - Date.parse(d.createdAt)) / 3_600_000)),
    waiting: imported.filter((d) => d.inImportPool && !d.ownerId && d.stage === 'NEW').length,
  };
}

// ---- Lost deals (SA-73) ----

export type LostFigures = { total: number; stages: string[]; rows: { reason: string | null; total: number; byStage: Record<string, number> }[] };
export const UNKNOWN_STAGE = 'UNKNOWN';

/** Deals that are Lost now, by reason (the commonest first) and by the stage they were lost from. */
export function lostDeals(deals: ReportDeal[]): LostFigures {
  const lost = deals.filter((d) => d.stage === 'LOST');
  const from = (d: ReportDeal) => d.lostFromStage ?? UNKNOWN_STAGE;
  const order = [...PATH, 'DECLINED', UNKNOWN_STAGE];
  const stages = [...new Set(lost.map(from))].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const rows = [...new Set(lost.map((d) => d.lostReason))]
    .map((reason) => {
      const those = lost.filter((d) => d.lostReason === reason);
      return { reason, total: those.length, byStage: Object.fromEntries(stages.map((s) => [s, those.filter((d) => from(d) === s).length])) };
    })
    .sort((a, b) => b.total - a.total || String(a.reason).localeCompare(String(b.reason)));
  return { total: lost.length, stages, rows };
}

// ---- Officer activity (SA-74) ----

export type ReportAttempt = { attemptedAt: string; agentId: string | null; outcome: string };
export type ReportQualified = { qualifiedAt: string; ownerId: string | null };
export type ActivityRow = { officerId: string | null; day: string; attempts: number; reached: number; qualified: number };

// Counted from the outcome, not the stored flag: attempts from before the flag count too.
const REACHED = ['CALL_BACK', 'NOT_INTERESTED', 'QUALIFIED'];

/** Per day, the latest first, and officer: attempts, those that Reached the Person, and Leads qualified. */
export function officerActivity(attempts: ReportAttempt[], qualified: ReportQualified[]): ActivityRow[] {
  const rows = new Map<string, ActivityRow>();
  const row = (officerId: string | null, at: string) => {
    const day = vietnamDay(at);
    const key = `${day} ${officerId}`;
    if (!rows.has(key)) rows.set(key, { officerId, day, attempts: 0, reached: 0, qualified: 0 });
    return rows.get(key)!;
  };
  for (const a of attempts) {
    const r = row(a.agentId, a.attemptedAt);
    r.attempts++;
    if (REACHED.includes(a.outcome)) r.reached++;
  }
  for (const q of qualified) row(q.ownerId, q.qualifiedAt).qualified++;
  return [...rows.values()].sort((a, b) => b.day.localeCompare(a.day) || b.attempts - a.attempts || String(a.officerId).localeCompare(String(b.officerId)));
}

export type OfficerTotal = Omit<ActivityRow, 'day'>;

/** The same rows added up per officer, the most attempts first. */
export function officerTotals(rows: ActivityRow[]): OfficerTotal[] {
  const totals = new Map<string | null, OfficerTotal>();
  for (const { officerId, attempts, reached, qualified } of rows) {
    const t = totals.get(officerId) ?? { officerId, attempts: 0, reached: 0, qualified: 0 };
    totals.set(officerId, { officerId, attempts: t.attempts + attempts, reached: t.reached + reached, qualified: t.qualified + qualified });
  }
  return [...totals.values()].sort((a, b) => b.attempts - a.attempts || String(a.officerId).localeCompare(String(b.officerId)));
}

// ---- Closed Cases within deadline (CS-72) ----

export type ClosedCase = { caseType: string | null; ownerId: string | null; closedInTime: boolean | null };
export type ClosedRow = { closed: number; inTime: number; late: number; noDeadline: number; inTimeShare: number | null };

const closedOf = (cases: ClosedCase[]): ClosedRow => {
  const inTime = cases.filter((c) => c.closedInTime === true).length;
  const late = cases.filter((c) => c.closedInTime === false).length;
  return { closed: cases.length, inTime, late, noDeadline: cases.length - inTime - late, inTimeShare: share(inTime, inTime + late) };
};

/** By type and by owner, the most closed first. A Case with no deadline counts as neither in time nor late. */
export function closedCases(cases: ClosedCase[]) {
  const by = <K extends 'caseType' | 'ownerId'>(key: K) =>
    [...new Set(cases.map((c) => c[key]))]
      .map((value) => ({ [key]: value, ...closedOf(cases.filter((c) => c[key] === value)) }) as Record<K, string | null> & ClosedRow)
      .sort((a, b) => b.closed - a.closed || String(a[key]).localeCompare(String(b[key])));
  return { total: closedOf(cases), byType: by('caseType'), byOwner: by('ownerId') };
}

// ---- Open Cases by age (CS-75) ----

export type OpenCase = { openedAt: string; status: string; ownerId: string | null };
/** `byAge`: under 1 day, then from 1, 3, 7 and 30 days, by the clock. */
export type OpenRow = { open: number; byAge: number[]; waitingOnBackOffice: number };
const AGES = [0, 1, 3, 7, 30];

/** How many are open by age and owner: the owner with the most first, and first of all those with no owner. */
export function openCases(cases: OpenCase[], now: Date): { total: OpenRow; byOwner: (OpenRow & { ownerId: string | null })[] } {
  const age = (c: OpenCase) => {
    const days = (now.getTime() - Date.parse(c.openedAt)) / DAY;
    return Math.max(0, AGES.filter((from) => days >= from).length - 1);
  };
  const rowOf = (those: OpenCase[]): OpenRow => ({
    open: those.length,
    byAge: AGES.map((_, i) => those.filter((c) => age(c) === i).length),
    waitingOnBackOffice: those.filter((c) => c.status === 'WAITING_ON_BACK_OFFICE').length,
  });
  const byOwner = [...new Set(cases.map((c) => c.ownerId))]
    .map((ownerId) => ({ ownerId, ...rowOf(cases.filter((c) => c.ownerId === ownerId)) }))
    .sort((a, b) => Number(!!a.ownerId) - Number(!!b.ownerId) || b.open - a.open || String(a.ownerId).localeCompare(String(b.ownerId)));
  return { total: rowOf(cases), byOwner };
}
