// When a deal reached each stage, for the reports (Phase 1b spec 4.2, 5.8; ADR 0021). Written in the
// same update as the stage. Pure, no imports, so its tests run on Node directly.

/** The stages on the way to Funded, in order. In assessment is passed through but keeps no time. */
const PATH = ['NEW', 'CONTACTED', 'QUALIFIED', 'APPLICATION', 'IN_ASSESSMENT', 'APPROVED', 'FUNDED'];
const TIME_OF = {
  CONTACTED: 'contactedAt',
  QUALIFIED: 'qualifiedAt',
  APPLICATION: 'applicationAt',
  APPROVED: 'approvedAt',
  FUNDED: 'fundedAt',
  DECLINED: 'declinedAt',
  LOST: 'lostAt',
} as const;

export type StageTime = (typeof TIME_OF)[keyof typeof TIME_OF];
export type StageHistory = Partial<Record<StageTime, string | null>> & { lostFromStage?: string | null };

/** The fields `stageTimes` reads, for a GraphQL selection. */
export const STAGE_TIME_FIELDS = [...Object.values(TIME_OF), 'lostFromStage'].join(' ');

/**
 * What to write with a move from one stage to another: the new stage's time, unless it has one from
 * before, and the same time for stages skipped on the way. Stages at or before the one left are not
 * filled in: if they are empty the deal is older than this record, and nobody knows when.
 */
export function stageTimes(from: string, to: string, deal: StageHistory, now: Date): StageHistory {
  if (from === to) return {};
  const at = now.toISOString();
  const start = from === 'LOST' ? (deal.lostFromStage ?? '') : from;
  const [left, reached] = [PATH.indexOf(start), PATH.indexOf(to)];
  // From a stage off the path (Declined), or an unknown one, only the new stage is certain.
  const passed = left >= 0 && reached > left ? PATH.slice(left + 1, reached + 1) : [to];
  const times: StageHistory = {};
  for (const stage of passed) {
    const field = TIME_OF[stage as keyof typeof TIME_OF];
    if (field && !deal[field]) times[field] = at;
  }
  if (to === 'LOST') times.lostFromStage = from;
  return times;
}
