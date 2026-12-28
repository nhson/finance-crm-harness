// Case routing (Phase 1a spec 5.7, CS-32): a new Case's deadline from its type's Deadline policy,
// in working hours from openedAt, and, when nobody owns it, the first matching Case routing rule's
// Team and the member who has waited longest among those available and under their open-Case limit.
import { CASE_TYPE_LABELS, labelOf } from '../logic/labels';
import { matchRule, pickMember, type Rule } from '../logic/routing';
import { gql, markAssigned, memberName, notify, openCaseCounts, policyHours, readTeam, teamLeadOrManagers, workingDeadline, type Team } from './crm';

export type Case = { id: string; subject: string | null; caseType: string | null; status: string | null; openedAt: string; clockStartedAt?: string | null; ownerId: string | null; dueAt: string | null };
/** The fields of a Case that routing and the deadline scan read, for a GraphQL selection. */
export const CASE_QUERY_FIELDS = 'id subject caseType status openedAt clockStartedAt ownerId dueAt';

export const caseTitle = (c: { subject: string | null }) => c.subject || 'Phiếu không có tiêu đề';

export async function readCase(id: string): Promise<Case | undefined> {
  const answer = await gql(`query($id: UUID!) { cases(filter: { id: { eq: $id } }) { edges { node { ${CASE_QUERY_FIELDS} } } } }`, { id });
  return answer.cases.edges[0]?.node;
}

export async function updateCase(id: string, data: Record<string, unknown>): Promise<void> {
  await gql('mutation($id: UUID!, $data: CaseUpdateInput!) { updateCase(id: $id, data: $data) { id } }', { id, data });
}

/** The Team the first active Case routing rule matching the type names, if any. */
export async function caseTeam(caseType: string | null): Promise<Team | undefined> {
  const answer = await gql('{ caseRoutings(first: 200) { edges { node { id priority active teamId caseType } } } }');
  const rules: Rule[] = answer.caseRoutings.edges.map(({ node }: any) => ({
    id: node.id,
    priority: node.priority,
    active: node.active,
    teamId: node.teamId,
    conditions: { caseType: node.caseType },
  }));
  const rule = matchRule(rules, { caseType });
  return rule?.teamId ? readTeam(rule.teamId) : undefined;
}

/** When a Case's clock started: when it was opened, or last reopened (Phase 1b spec 5.5). */
export const clockStart = (c: Pick<Case, 'openedAt' | 'clockStartedAt'>) => new Date(c.clockStartedAt ?? c.openedAt);

/** The Case deadline: the type's policy in working hours from when its clock started, or null when no policy covers the type. */
export async function caseDueAt(c: Pick<Case, 'caseType' | 'openedAt' | 'clockStartedAt'>): Promise<string | null> {
  const policy = await policyHours('CASE_TYPE', c.caseType);
  return policy ? (await workingDeadline(clockStart(c), policy.hours)).toISOString() : null;
}

export type CaseRoutingResult =
  | { outcome: 'assigned'; ownerId: string; teamId: string; dueAt: string | null }
  | { outcome: 'already-owned'; dueAt: string | null }
  | { outcome: 'no-rule' | 'nobody-free'; notified: number; dueAt: string | null };

/**
 * Sets a new Case's deadline (always from its type's policy: dueAt is read-only for staff) and, if
 * nobody owns it, routes it (spec 5.7).
 */
export async function routeCase(c: Case, now = new Date()): Promise<CaseRoutingResult> {
  const dueAt = await caseDueAt(c);
  // A Case created with an owner keeps it; it still gets its deadline (CS-32: from the moment it opens).
  if (c.ownerId) {
    await updateCase(c.id, { dueAt });
    return { outcome: 'already-owned', dueAt };
  }

  const team = await caseTeam(c.caseType);
  const picked = team && pickMember(team.memberships, await openCaseCounts(team.memberships.map((m) => m.memberId).filter((id): id is string => !!id)));
  if (!team || !picked) {
    await updateCase(c.id, { dueAt });
    const notified = await notify({
      title: `Phiếu chưa được phân công: ${caseTitle(c)}`,
      body: team
        ? `Không ai trong nhóm ${team.name} nhận được phiếu "${caseTitle(c)}": mọi thành viên đều không sẵn sàng hoặc đã đủ việc. Hãy tự phân công, hoặc sửa giới hạn hay tình trạng sẵn sàng của thành viên trong Cài đặt → Thành viên nhóm.`
        : `Không có quy tắc nào khớp với phiếu "${caseTitle(c)}" (loại: ${labelOf(CASE_TYPE_LABELS, c.caseType)}). Hãy tự phân công, hoặc thêm quy tắc trong Cài đặt → Phân công phiếu.`,
      assigneeIds: await teamLeadOrManagers(team),
      target: { caseId: c.id },
    });
    return { outcome: team ? 'nobody-free' : 'no-rule', notified, dueAt };
  }

  await updateCase(c.id, { ownerId: picked.memberId, dueAt });
  await markAssigned(picked.id, now);
  console.log(`Case ${c.id} assigned to ${memberName(picked)} (${team.name}), due ${dueAt ?? 'not set: no Deadline policy for its type'}`);
  return { outcome: 'assigned', ownerId: picked.memberId!, teamId: team.id, dueAt };
}
