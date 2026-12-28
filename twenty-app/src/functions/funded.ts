// Funded by import (Phase 1b spec 5.7, ADR 0020; SA-47): a deal is won when its loan or card arrives
// in the Daily Extract. A scan links the two when there is no doubt; otherwise a manager chooses in
// Move stage. The decisions are in logic/funded-match.ts.
import { FUNDABLE_STAGES, planFunded, type FundableDeal, type NewAccount } from '../logic/funded-match';
import { labelOf, PRODUCT_TYPE_LABELS } from '../logic/labels';
import { STAGE_TIME_FIELDS, stageTimes, type StageHistory } from '../logic/stage-times';
import { gql, managerIds, nodes, noteStageMove, notify, readAll } from './crm';
import { ruleTeam, LEAD_FIELDS, type Lead } from './lead-routing';
import { callingManager } from './staff';

const PEOPLE_AT_ONCE = 100;
/** A run stops writing after this and the next one carries on; the function's own limit is 4 minutes. */
const BUDGET_MS = 180_000;

// ---- The manager's choice, in Move stage ----

export type FundingAccount = { id: string; accountNo: string; productType: string | null; productName: string | null; openedDate: string | null };

/** The Person's accounts that no Funded deal has, newest first: what a manager may choose from. */
export async function freeAccountsOf(personId: string | null): Promise<FundingAccount[]> {
  if (!personId) return [];
  const accounts = await readAll<FundingAccount & { fundedDeals: any }>(
    'financialAccounts',
    'filter: { holderId: { eq: $person } }, orderBy: [{ openedDate: DescNullsLast }]',
    'id accountNo productType productName openedDate fundedDeals(first: 50) { edges { node { stage } } }',
    ', $person: UUID!',
    { person: personId },
  );
  return accounts
    .filter((a) => !nodes<{ stage: string }>(a.fundedDeals).some((d) => d.stage === 'FUNDED'))
    .map(({ fundedDeals: _, ...account }) => account);
}

/** What the Move stage form needs to offer Funded. Only managers may; anyone else learns nothing more. */
export async function fundingOptions(request: { opportunityId?: string } | null): Promise<{ status: number; body: Record<string, unknown> }> {
  if (!(await callingManager())) return { status: 200, body: { mayFund: false, accounts: [] } };
  if (!request?.opportunityId) return { status: 400, body: { error: 'Hãy gửi cơ hội.' } };
  const { opportunities } = await gql('query($id: UUID!) { opportunities(filter: { id: { eq: $id } }) { edges { node { pointOfContactId } } } }', { id: request.opportunityId });
  const [deal] = nodes<{ pointOfContactId: string | null }>(opportunities);
  return { status: 200, body: { mayFund: true, accounts: await freeAccountsOf(deal?.pointOfContactId ?? null) } };
}

/** An account given to this deal leaves any other: one that was moved back out of Funded. */
export const releaseAccount = (accountId: string, keepDealId: string) =>
  gql(
    'mutation($account: UUID!, $deal: UUID!) { updateOpportunities(filter: { and: [{ financialAccountId: { eq: $account } }, { id: { neq: $deal } }, { stage: { neq: FUNDED } }] }, data: { financialAccountId: null }) { id } }',
    { account: accountId, deal: keepDealId },
  );

// ---- The scan ----

type Deal = FundableDeal & Pick<Lead, 'name' | 'stage'> & { record: Lead & StageHistory };

async function openDeals(): Promise<Deal[]> {
  const records = await readAll<Lead & StageHistory & { pointOfContactId: string; productType: string; createdAt: string; fundingReviewAsked: boolean | null }>(
    'opportunities',
    `filter: { and: [{ stage: { in: [${FUNDABLE_STAGES.join(', ')}] } }, { financialAccountId: { is: NULL } }, { pointOfContactId: { is: NOT_NULL } }, { productType: { is: NOT_NULL } }] }, orderBy: [{ createdAt: AscNullsLast }]`,
    `${LEAD_FIELDS} pointOfContactId createdAt fundingReviewAsked ${STAGE_TIME_FIELDS}`,
  );
  return records.map((r) => ({
    id: r.id, name: r.name, stage: r.stage, personId: r.pointOfContactId, productType: r.productType, createdAt: r.createdAt, reviewAsked: !!r.fundingReviewAsked, record: r,
  }));
}

async function accountsOf(personIds: string[]): Promise<NewAccount[]> {
  const all: NewAccount[] = [];
  for (let i = 0; i < personIds.length; i += PEOPLE_AT_ONCE) {
    const accounts = await readAll<Omit<NewAccount, 'linked'> & { fundedDeals: any }>(
      'financialAccounts',
      'filter: { holderId: { in: $people } }, orderBy: [{ createdAt: AscNullsLast }]',
      'id holderId productType openedDate fundedDeals(first: 1) { edges { node { id } } }',
      ', $people: [UUID!]',
      { people: personIds.slice(i, i + PEOPLE_AT_ONCE) },
    );
    all.push(...accounts.map(({ fundedDeals, ...a }) => ({ ...a, linked: fundedDeals.edges.length > 0 })));
  }
  return all;
}

async function fund(deal: Deal, accountId: string): Promise<string> {
  // Only if it is still as it was read: someone may have moved it since.
  const { updateOpportunities } = await gql(
    `mutation($id: UUID!, $data: OpportunityUpdateInput!) { updateOpportunities(filter: { and: [{ id: { eq: $id } }, { stage: { eq: ${deal.stage} } }, { financialAccountId: { is: NULL } }] }, data: $data) { id } }`,
    { id: deal.id, data: { stage: 'FUNDED', ...stageTimes(deal.stage, 'FUNDED', deal.record, new Date()), financialAccountId: accountId, fundingReviewAsked: false } },
  );
  if (!updateOpportunities.length) return 'changed-meanwhile';
  await noteStageMove(deal.id, deal.stage, 'FUNDED', 'CRM tự chuyển vì tài khoản của khách hàng đã có trong dữ liệu hằng ngày.');
  return 'funded';
}

const markAsked = (ids: string[], asked: boolean) =>
  gql('mutation($ids: [UUID!], $asked: Boolean) { updateOpportunities(filter: { id: { in: $ids } }, data: { fundingReviewAsked: $asked }) { id } }', { ids, asked });

/** One Task: to the lead of the first deal's Team when they are a manager, since only managers choose Funded. */
async function askManager(deals: Deal[], accounts: number): Promise<string> {
  const managers = await managerIds();
  const lead = (await ruleTeam(deals[0]!.record))?.leadId;
  const product = labelOf(PRODUCT_TYPE_LABELS, deals[0]!.productType).toLowerCase();
  const told = await notify({
    title: `Chọn tài khoản cho cơ hội: ${deals[0]!.name}`,
    body: `Khách hàng có ${accounts} ${product} mới và ${deals.length} cơ hội có thể khớp: ${deals.map((d) => `"${d.name}"`).join(', ')}. CRM không tự chọn. Hãy mở đúng cơ hội, bấm Chuyển giai đoạn, chọn Đã giải ngân và chọn tài khoản.`,
    assigneeIds: lead && managers.includes(lead) ? [lead] : managers,
    target: { opportunityId: deals[0]!.id },
  });
  if (!told) return 'no-manager';
  await markAsked(deals.map((d) => d.id), true);
  return 'asked';
}

/** Reads current state on every run, so a run that was lost or stopped is caught up by the next one. */
export async function scanFunded(): Promise<Record<string, number>> {
  const stopAt = Date.now() + BUDGET_MS;
  const deals = await openDeals();
  const plan = planFunded(deals, await accountsOf([...new Set(deals.map((d) => d.personId))]));
  const tally: Record<string, number> = {};
  const work = [
    ...plan.link.map(({ deal, accountId }) => ({ id: deal.id, act: () => fund(deal, accountId) })),
    ...plan.ask.map(({ deals: doubtful, accounts }) => ({ id: doubtful[0]!.id, act: () => askManager(doubtful, accounts) })),
  ];
  if (plan.settled.length) await markAsked(plan.settled.map((d) => d.id), false);
  for (const [done, { id, act }] of work.entries()) {
    if (Date.now() > stopAt) {
      tally['left-for-next-run'] = work.length - done;
      break;
    }
    // One deal failing must not stop the others; the next run tries it again.
    const outcome = await act().catch((error: Error) => {
      console.error(`funded-scan: deal ${id} failed: ${error.message}`);
      return 'failed';
    });
    tally[outcome] = (tally[outcome] ?? 0) + 1;
  }
  return tally;
}
