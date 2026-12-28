// Time to first contact, for the reports (Phase 1b spec 4.2, 5.8). Pure, no imports, so its tests run
// on Node directly.

export type FirstContactResult = 'WAITING' | 'IN_TIME' | 'LATE';
export type FirstContact = {
  firstAssignedAt: string | null;
  firstContactAt: string | null;
  firstContactDueAt: string | null;
  firstContactResult: FirstContactResult | null;
};

/**
 * What to write with a new owner and deadline (null when no policy sets one). The first assignment is
 * kept; one with an owner but no time was assigned before times were kept, and stays without.
 */
export function assignment(lead: { ownerId: string | null; firstAssignedAt: string | null; firstContactAt: string | null }, at: Date, dueAt: string | null) {
  return {
    ...(lead.ownerId || lead.firstAssignedAt ? {} : { firstAssignedAt: at.toISOString() }),
    ...(dueAt && !lead.firstContactAt ? { firstContactResult: 'WAITING' as const } : {}),
  };
}

/** What the first Contact attempt writes. `workingMinutes` counts them between two moments; without it they are left out. */
export function firstContact(lead: FirstContact, attemptedAt: string, workingMinutes?: (from: Date, to: Date) => number) {
  if (lead.firstContactAt) return {};
  const at = new Date(attemptedAt);
  const inTime = lead.firstContactDueAt && at.getTime() <= Date.parse(lead.firstContactDueAt);
  return {
    firstContactAt: at.toISOString(),
    ...(lead.firstAssignedAt && workingMinutes ? { firstContactMinutes: Math.round(workingMinutes(new Date(lead.firstAssignedAt), at)) } : {}),
    // Late for good once the deadline was missed, whoever calls in the end.
    ...(lead.firstContactDueAt && lead.firstContactResult !== 'LATE' ? { firstContactResult: inTime ? ('IN_TIME' as const) : ('LATE' as const) } : {}),
  };
}
