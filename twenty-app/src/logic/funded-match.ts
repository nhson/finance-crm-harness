// Which new Financial Account funds which deal (Phase 1b spec 5.7, ADR 0020; SA-47). Pure;
// functions/funded.ts reads and writes. No imports, so its tests run on Node directly.

/** Deals far enough along for an account to be theirs. */
export const FUNDABLE_STAGES = ['APPLICATION', 'IN_ASSESSMENT', 'APPROVED'];

export type FundableDeal = { id: string; personId: string; productType: string; createdAt: string; reviewAsked: boolean };
/** `openedDate` is a day, "2027-01-04"; `linked` when a deal has the account already. */
export type NewAccount = { id: string; holderId: string; productType: string | null; openedDate: string | null; linked: boolean };

const VIETNAM_MS = 7 * 3_600_000;
/** The day in Vietnam, which is what an account's opened date is written in. */
const localDay = (iso: string) => new Date(Date.parse(iso) + VIETNAM_MS).toISOString().slice(0, 10);

/** The same Person and product, opened on or after the day the deal was created, and not linked. */
export const fits = (deal: FundableDeal, account: NewAccount): boolean =>
  !account.linked &&
  account.holderId === deal.personId &&
  account.productType === deal.productType &&
  !!account.openedDate &&
  account.openedDate.slice(0, 10) >= localDay(deal.createdAt);

export type FundedPlan<D extends FundableDeal> = {
  /** One deal and one account: these belong together. */
  link: { deal: D; accountId: string }[];
  /** More than one of either: a manager chooses, and has not been asked about every one of these deals. */
  ask: { deals: D[]; accounts: number }[];
  /** Asked about earlier with nothing left to choose, so a later doubt is a new question. */
  settled: D[];
};

/**
 * Deals and accounts of one Person and product are looked at together: the oldest deal fits every
 * account that any other deal fits, so there is one choice per Person and product.
 */
export function planFunded<D extends FundableDeal>(deals: D[], accounts: NewAccount[]): FundedPlan<D> {
  const plan: FundedPlan<D> = { link: [], ask: [], settled: [] };
  const key = (personId: string, productType: string | null) => `${personId}:${productType}`;
  const accountsOf = new Map<string, NewAccount[]>();
  for (const a of accounts) accountsOf.set(key(a.holderId, a.productType), [...(accountsOf.get(key(a.holderId, a.productType)) ?? []), a]);
  const groups = new Map<string, D[]>();
  for (const d of deals) groups.set(key(d.personId, d.productType), [...(groups.get(key(d.personId, d.productType)) ?? []), d]);

  for (const [group, all] of groups) {
    const candidates = accountsOf.get(group) ?? [];
    const fitting = all.filter((d) => candidates.some((a) => fits(d, a)));
    const matching = candidates.filter((a) => all.some((d) => fits(d, a)));
    plan.settled.push(...all.filter((d) => d.reviewAsked && !fitting.includes(d)));
    if (fitting.length === 1 && matching.length === 1) plan.link.push({ deal: fitting[0]!, accountId: matching[0]!.id });
    else if (fitting.some((d) => !d.reviewAsked)) plan.ask.push({ deals: fitting, accounts: matching.length });
  }
  return plan;
}
