// Routing decisions (Phase 1a spec 5.1, 5.2, 5.7), and handing out the Import pool (Phase 1b spec
// 5.3, ADR 0017). Pure: the logic functions read the rules,
// memberships and open-work counts and pass them in. No imports, so its tests run on Node directly.

/** A Routing rule or Case routing rule. A condition left empty matches anything. */
export type Rule = {
  id: string;
  priority: number;
  active: boolean;
  teamId: string | null;
  conditions: Record<string, string | null | undefined>;
};

export type Membership = {
  id: string;
  memberId: string | null;
  limit: number;
  available: boolean;
  lastAssignedAt: string | null;
  createdAt: string;
};

/** The first active rule, lowest priority first (then by id, so ties are stable), whose every set condition equals the record's value. */
export function matchRule<R extends Rule>(rules: R[], record: Record<string, string | null | undefined>): R | undefined {
  return [...rules]
    .filter((r) => r.active)
    .sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id))
    .find((r) => Object.entries(r.conditions).every(([field, wanted]) => wanted == null || wanted === record[field]));
}

const time = (iso: string | null) => (iso ? Date.parse(iso) : -Infinity);

/**
 * The member who gets the next record: available, holding fewer open records than their limit
 * (`openCount` by member id), not `except`; of those, whoever has waited longest since their last
 * assignment (never assigned first), then the longest-standing membership. Turn-taking by time
 * rather than a counter means a member skipped while full or away is not jumped over (spike S13).
 */
export function pickMember<M extends Membership>(memberships: M[], openCount: Map<string, number>, except?: string | null): M | undefined {
  return memberships
    .filter((m) => m.memberId && m.available && m.memberId !== except && (openCount.get(m.memberId) ?? 0) < m.limit)
    .sort((a, b) => time(a.lastAssignedAt) - time(b.lastAssignedAt) || time(a.createdAt) - time(b.createdAt) || a.id.localeCompare(b.id))[0];
}

/** A place only for new Leads from other sources: an officer takes pool Leads up to the limit less these. */
export const roomFor = (membership: Membership, freePlaces: number): Membership => ({ ...membership, limit: Math.max(0, membership.limit - freePlaces) });

/** Whether anyone in the Teams could still take a Lead from the pool. */
export const anyRoom = (teams: Membership[][], openCount: Map<string, number>, freePlaces: number) =>
  teams.some((members) => pickMember(members.map((m) => roomFor(m, freePlaces)), openCount));

/**
 * Who gets each Lead, oldest first, in turn (as routing picks). `teamOf` gives the members of a
 * Lead's Team, or undefined when no rule matches. A Lead nobody has room for stays, and does not
 * hold up a younger one of another Team. `openCount` and the members' last assignment are kept up to
 * date in place, so the next call carries on from here.
 */
export function planHandOut<L extends { id: string }, M extends Membership>(
  leads: L[],
  teamOf: (lead: L) => M[] | undefined,
  openCount: Map<string, number>,
  freePlaces: number,
  now: Date,
): { lead: L; member: M }[] {
  const plan: { lead: L; member: M }[] = [];
  for (const lead of leads) {
    const members = teamOf(lead);
    const picked = members && pickMember(members.map((m) => roomFor(m, freePlaces)), openCount);
    if (!picked) continue;
    const member = members.find((m) => m.id === picked.id)!;
    openCount.set(member.memberId!, (openCount.get(member.memberId!) ?? 0) + 1);
    // A millisecond apart, so the turn moves on within one run.
    member.lastAssignedAt = new Date(now.getTime() + plan.length).toISOString();
    plan.push({ lead, member });
  }
  return plan;
}
