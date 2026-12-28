// What a Contact attempt's outcome does to its Opportunity (Phase 1a spec 5.3). Pure: the logic
// function reads the Opportunity and the Sales setting, and writes the result. No imports, so its
// tests run on Node directly.

export type Outcome = 'NO_ANSWER' | 'WRONG_NUMBER' | 'CALL_BACK' | 'NOT_INTERESTED' | 'QUALIFIED';

/** Outcomes in which the officer spoke to the Person (GLOSSARY: Reached). */
export const isReached = (outcome: Outcome) => outcome === 'CALL_BACK' || outcome === 'NOT_INTERESTED' || outcome === 'QUALIFIED';

export type OutcomeEffect = {
  update: {
    firstContactDueAt: null;
    failedAttempts?: number;
    nextActionAt?: string | null;
    stage?: 'CONTACTED' | 'LOST';
    lostReason?: 'UNREACHABLE' | 'NOT_INTERESTED';
  };
  /** A Task for the owner: at the callback time, to set a missing callback time, or to move the deal on. */
  task?: { kind: 'callback'; dueAt: string } | { kind: 'missing-callback-time' } | { kind: 'move-to-qualified' };
};

// Stages where the deal is over: an attempt is recorded, but changes nothing more.
const CLOSED = ['LOST', 'FUNDED', 'DECLINED'];

export function outcomeEffect(
  opportunity: { stage: string; failedAttempts: number | null },
  attempt: { outcome: Outcome; callbackAt: string | null },
  failedAttemptLimit: number,
): OutcomeEffect {
  const update: OutcomeEffect['update'] = { firstContactDueAt: null };
  if (CLOSED.includes(opportunity.stage)) return { update };
  const toContacted = opportunity.stage === 'NEW' ? { stage: 'CONTACTED' as const } : {};

  switch (attempt.outcome) {
    case 'NO_ANSWER':
    case 'WRONG_NUMBER': {
      const failedAttempts = (opportunity.failedAttempts ?? 0) + 1;
      const atLimit = failedAttempts >= Math.max(1, failedAttemptLimit);
      return { update: { ...update, failedAttempts, nextActionAt: null, ...(atLimit ? { stage: 'LOST', lostReason: 'UNREACHABLE' } : {}) } };
    }
    case 'CALL_BACK':
      return attempt.callbackAt
        ? { update: { ...update, ...toContacted, nextActionAt: attempt.callbackAt }, task: { kind: 'callback', dueAt: attempt.callbackAt } }
        : { update: { ...update, ...toContacted }, task: { kind: 'missing-callback-time' } };
    case 'NOT_INTERESTED':
      return { update: { ...update, stage: 'LOST', lostReason: 'NOT_INTERESTED', nextActionAt: null } };
    case 'QUALIFIED':
      return { update: { ...update, ...toContacted, nextActionAt: null }, task: { kind: 'move-to-qualified' } };
  }
}
