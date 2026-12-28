// Working-hours arithmetic (Phase 1a spec 5): a deadline is a number of working hours after a
// moment, counted only while the Working calendar is open and the day is not a Holiday, in the
// calendar's own time zone. Pure: the logic functions load the calendar and Holidays and pass them in.
// No imports, so its tests run on Node directly.

/** Minutes after local midnight that a day opens and closes; null for a closed day. */
export type DayHours = { open: number; close: number } | null;

export type WorkingCalendar = {
  timeZone: string;
  /** Indexed by day of the week, 0 = Sunday, as Date#getUTCDay. */
  days: DayHours[];
};

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
// Ten years of days: past this, the calendar has no working time at all.
const MAX_DAYS = 3660;

function minutes(field: string, value: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) throw new Error(`Working calendar: ${field} must be a time like 08:00, not "${value}"`);
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Reads a Working calendar record: `timeZone` and, per weekday, `<day>Start` and `<day>End` (HH:MM, both empty for a closed day). */
export function calendarFromRecord(record: Record<string, string | null | undefined>): WorkingCalendar {
  const timeZone = record.timeZone || 'Asia/Ho_Chi_Minh';
  const days = WEEKDAYS.map((day): DayHours => {
    const start = record[`${day}Start`];
    const end = record[`${day}End`];
    if (!start && !end) return null;
    if (!start || !end) throw new Error(`Working calendar: ${day} needs both a start and an end, or neither for a closed day`);
    const open = minutes(`${day}Start`, start);
    const close = minutes(`${day}End`, end);
    if (close <= open) throw new Error(`Working calendar: ${day} ends (${end}) before it starts (${start})`);
    return { open, close };
  });
  return { timeZone, days };
}

/** How far `timeZone` is ahead of UTC at `instant`, in milliseconds. */
function offset(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - (instant - (instant % 1000));
}

/** The local calendar date (as a UTC midnight) that `instant` falls on in `timeZone`. */
const localDate = (instant: number, timeZone: string) => {
  const local = instant + offset(instant, timeZone);
  return local - (((local % DAY) + DAY) % DAY);
};

/** The instant at `minute` minutes after local midnight of `date` (a UTC midnight) in `timeZone`. */
function instantAt(date: number, minute: number, timeZone: string): number {
  const wall = date + minute * MINUTE;
  // The offset at the wall time read as UTC is right except within hours of a daylight-saving
  // change; a second pass settles it.
  let instant = wall - offset(wall, timeZone);
  instant = wall - offset(instant, timeZone);
  return instant;
}

const isoDate = (date: number) => new Date(date).toISOString().slice(0, 10);

/**
 * The moment `hours` working hours after `start`. Counting starts at `start` if the calendar is
 * open then, otherwise at its next opening. `holidays` holds local dates, YYYY-MM-DD.
 */
export function addWorkingHours(start: Date, hours: number, calendar: WorkingCalendar, holidays: Set<string>): Date {
  let remaining = hours * 60 * MINUTE;
  let cursor = start.getTime();
  let date = localDate(cursor, calendar.timeZone);
  for (let i = 0; i < MAX_DAYS; i++, date += DAY) {
    const day = calendar.days[new Date(date).getUTCDay()];
    if (!day || holidays.has(isoDate(date))) continue;
    const open = instantAt(date, day.open, calendar.timeZone);
    const close = instantAt(date, day.close, calendar.timeZone);
    const from = Math.max(cursor, open);
    if (from >= close) continue;
    if (remaining <= close - from) return new Date(from + remaining);
    remaining -= close - from;
    cursor = close;
  }
  throw new Error('Working calendar: no working hours in the next ten years (every day closed?)');
}

/** The working hours between `start` and `end` (none if `end` is not after `start`): the inverse of addWorkingHours. */
export function workingHoursBetween(start: Date, end: Date, calendar: WorkingCalendar, holidays: Set<string>): number {
  const stop = end.getTime();
  let total = 0;
  let date = localDate(start.getTime(), calendar.timeZone);
  for (let i = 0; i < MAX_DAYS && date <= stop; i++, date += DAY) {
    const day = calendar.days[new Date(date).getUTCDay()];
    if (!day || holidays.has(isoDate(date))) continue;
    const from = Math.max(start.getTime(), instantAt(date, day.open, calendar.timeZone));
    const to = Math.min(stop, instantAt(date, day.close, calendar.timeZone));
    if (to > from) total += to - from;
  }
  return total / (60 * MINUTE);
}
