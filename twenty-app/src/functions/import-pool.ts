// Hands out the Import pool (Phase 1b spec 5.3, ADR 0017), after new Leads have been routed: the
// oldest imported Leads go to officers in turn, while they hold fewer open Leads than their limit
// less the places kept for new Leads. The first-contact deadline starts then.
import { assignment } from '../logic/first-contact';
import { anyRoom, matchRule, planHandOut } from '../logic/routing';
import { gql, LEAD_STAGES, markAssigned, nodes, openLeadCounts, policyHours, readTeam, workingTime, type Team } from './crm';
import { LEAD_FIELDS, routingRules, type Lead } from './lead-routing';

const PAGE = 200;
const BUDGET_MS = 60_000;
const DEFAULT_FREE_PLACES = 5;

async function freePlaces(): Promise<number> {
  const answer = await gql('{ salesSettings(first: 1, orderBy: [{ createdAt: AscNullsLast }]) { edges { node { freePlaces } } } }');
  return answer.salesSettings.edges[0]?.node.freePlaces ?? DEFAULT_FREE_PLACES;
}

async function poolPage(after: string | null): Promise<{ leads: Lead[]; next: string | null }> {
  const { opportunities } = await gql(
    `query($after: String) { opportunities(
      filter: { and: [{ inImportPool: { eq: true } }, { stage: { eq: ${LEAD_STAGES[0]} } }, { ownerId: { is: NULL } }] },
      first: ${PAGE}, after: $after, orderBy: [{ createdAt: AscNullsLast }]) { pageInfo { hasNextPage endCursor } edges { node { ${LEAD_FIELDS} } } } }`,
    { after },
  );
  return { leads: nodes<Lead>(opportunities), next: opportunities.pageInfo.hasNextPage ? opportunities.pageInfo.endCursor : null };
}

export async function handOutImportPool(now = new Date()): Promise<Record<string, number>> {
  const stopAt = Date.now() + BUDGET_MS;
  let page = await poolPage(null);
  if (!page.leads.length) return {};

  const rules = await routingRules();
  const teams = new Map<string, Team>();
  for (const id of new Set(rules.filter((r) => r.active && r.teamId).map((r) => r.teamId!))) {
    const team = await readTeam(id);
    if (team) teams.set(id, team);
  }
  const everyone = [...teams.values()].map((t) => t.memberships);
  const open = await openLeadCounts([...new Set(everyone.flat().flatMap((m) => m.memberId ?? []))]);
  const free = await freePlaces();
  const membersFor = (lead: Lead) => {
    const rule = matchRule(rules, { productType: lead.productType, source: lead.source, province: lead.pointOfContact?.province ?? null });
    return teams.get(rule?.teamId ?? '')?.memberships;
  };

  const time = await workingTime();
  const hours = new Map<string, number | undefined>();
  const dueFrom = async (source: string | null) => {
    if (!hours.has(source ?? '')) hours.set(source ?? '', (await policyHours('LEAD_SOURCE', source))?.hours);
    const h = hours.get(source ?? '');
    return h === undefined ? null : time.add(now, h).toISOString();
  };

  let handedOut = 0;
  for (;;) {
    for (const { lead, member } of planHandOut(page.leads, membersFor, open, free, now)) {
      if (Date.now() > stopAt) return { 'from-pool': handedOut };
      const due = await dueFrom(lead.source);
      // Only if it is still waiting: a manager may have given it to someone since it was read.
      const { updateOpportunities } = await gql(
        'mutation($id: UUID!, $data: OpportunityUpdateInput!) { updateOpportunities(filter: { and: [{ id: { eq: $id } }, { ownerId: { is: NULL } }, { inImportPool: { eq: true } }] }, data: $data) { id } }',
        { id: lead.id, data: { ownerId: member.memberId, firstContactDueAt: due, nextActionAt: due, inImportPool: false, ...assignment(lead, now, due) } },
      );
      if (!updateOpportunities.length) continue;
      await markAssigned(member.id, new Date(member.lastAssignedAt!));
      handedOut++;
    }
    // Leads left over have no room now. Look further only for a Team that still has some.
    if (!page.next || !anyRoom(everyone, open, free)) break;
    page = await poolPage(page.next);
  }
  return handedOut ? { 'from-pool': handedOut } : {};
}
