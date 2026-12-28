// Lead routing (Phase 1a spec 5.1): the first matching Routing rule's Team, the member who has
// waited longest among those available and under their limit, and the first-contact deadline in
// working hours. Also used to reassign a Lead whose first contact was missed (5.2).
import { assignment } from '../logic/first-contact';
import { matchRule, pickMember, type Rule } from '../logic/routing';
import { gql, managerIds, markAssigned, memberName, notify, openLeadCounts, policyHours, readTeam, workingDeadline, type Team } from './crm';
import { labelOf, LEAD_SOURCE_LABELS, PRODUCT_TYPE_LABELS } from '../logic/labels';

export type Lead = {
  id: string;
  name: string;
  stage: string;
  ownerId: string | null;
  productType: string | null;
  source: string | null;
  reassignedOnce: boolean;
  inImportPool: boolean | null;
  firstAssignedAt: string | null;
  firstContactAt: string | null;
  pointOfContact: { province: string | null } | null;
};

/** The fields of a Lead that routing reads, for a GraphQL selection. */
export const LEAD_FIELDS = 'id name stage ownerId productType source reassignedOnce inImportPool firstAssignedAt firstContactAt pointOfContact { province }';

export async function readLead(id: string): Promise<Lead | undefined> {
  const answer = await gql(`query($id: UUID!) { opportunities(filter: { id: { eq: $id } }) { edges { node { ${LEAD_FIELDS} } } } }`, { id });
  return answer.opportunities.edges[0]?.node;
}

export async function routingRules(): Promise<Rule[]> {
  const answer = await gql('{ routingRules(first: 200) { edges { node { id priority active teamId productType source province } } } }');
  return answer.routingRules.edges.map(({ node }: any) => ({
    id: node.id,
    priority: node.priority,
    active: node.active,
    teamId: node.teamId,
    conditions: { productType: node.productType, source: node.source, province: node.province },
  }));
}

/** The Team the first matching Routing rule names for this Lead, if any. */
export async function ruleTeam(lead: Lead): Promise<Team | undefined> {
  const rule = matchRule(await routingRules(), { productType: lead.productType, source: lead.source, province: lead.pointOfContact?.province ?? null });
  return rule?.teamId ? readTeam(rule.teamId) : undefined;
}

/** The member of `team` who gets the next Lead (spec 5.1 step 2), never `except`. */
export async function pickFromTeam(team: Team, except?: string | null) {
  const counts = await openLeadCounts(team.memberships.map((m) => m.memberId).filter((id): id is string => !!id));
  return pickMember(team.memberships, counts, except);
}

/** Gives the Lead to the picked member, with a new first-contact deadline (and any `extra` fields). */
export async function giveLead(lead: Lead, picked: Team['memberships'][number], now: Date, extra: Record<string, unknown> = {}): Promise<string | null> {
  const due = (await firstContactDue(lead.source, now))?.toISOString() ?? null;
  await gql('mutation($id: UUID!, $data: OpportunityUpdateInput!) { updateOpportunity(id: $id, data: $data) { id } }', {
    id: lead.id,
    data: { ownerId: picked.memberId, firstContactDueAt: due, nextActionAt: due, ...assignment(lead, now, due), ...extra },
  });
  await markAssigned(picked.id, now);
  return due;
}

/** Records the first assignment made by hand, once. */
export async function stampFirstAssigned(id: string, at: string): Promise<{ outcome: string }> {
  const { updateOpportunities } = await gql(
    'mutation($id: UUID!, $at: DateTime) { updateOpportunities(filter: { and: [{ id: { eq: $id } }, { firstAssignedAt: { is: NULL } }] }, data: { firstAssignedAt: $at }) { id } }',
    { id, at },
  );
  return { outcome: updateOpportunities.length ? 'stamped' : 'skipped' };
}

/** The first-contact deadline for a Lead from `source`, or null when no Deadline policy covers it. */
export async function firstContactDue(source: string | null, from: Date): Promise<Date | null> {
  const policy = await policyHours('LEAD_SOURCE', source);
  return policy ? workingDeadline(from, policy.hours) : null;
}

export type RoutingResult =
  | { outcome: 'assigned'; ownerId: string; teamId: string; firstContactDueAt: string | null }
  | { outcome: 'no-rule' | 'nobody-free'; notified: number };

/** Routes a new Lead (spec 5.1): its rule's Team, the next member in turn, or a Task when it cannot. */
export async function assignLead(lead: Lead, now = new Date()): Promise<RoutingResult> {
  const team = await ruleTeam(lead);
  if (!team) {
    const notified = await notify({
      title: `Khách tiềm năng chưa được phân công: ${lead.name}`,
      body: `Không có quy tắc nào khớp với "${lead.name}" (sản phẩm: ${labelOf(PRODUCT_TYPE_LABELS, lead.productType)}, nguồn: ${labelOf(LEAD_SOURCE_LABELS, lead.source)}, tỉnh/thành phố: ${lead.pointOfContact?.province ?? 'không có'}). Hãy tự phân công, hoặc thêm quy tắc trong Cài đặt → Quy tắc phân công.`,
      assigneeIds: await managerIds(),
      target: { opportunityId: lead.id },
    });
    return { outcome: 'no-rule', notified };
  }

  const picked = await pickFromTeam(team);
  if (!picked) {
    const notified = await notify({
      title: `Khách tiềm năng chưa được phân công: ${lead.name}`,
      body: `Không ai trong nhóm ${team.name} nhận được "${lead.name}": mọi thành viên đều không sẵn sàng hoặc đã đủ việc. Hãy tự phân công, hoặc sửa giới hạn hay tình trạng sẵn sàng của thành viên trong Cài đặt → Thành viên nhóm.`,
      assigneeIds: team.leadId ? [team.leadId] : await managerIds(),
      target: { opportunityId: lead.id },
    });
    return { outcome: 'nobody-free', notified };
  }

  const due = await giveLead(lead, picked, now);
  console.log(`Lead ${lead.id} assigned to ${memberName(picked)} (${team.name}), first contact due ${due ?? 'not set: no Deadline policy for its source'}`);
  return { outcome: 'assigned', ownerId: picked.memberId!, teamId: team.id, firstContactDueAt: due };
}
