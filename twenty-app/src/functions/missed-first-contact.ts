// Missed first contact (Phase 1a spec 5.2): open Leads past firstContactDueAt. The first miss goes to
// the next member of the Lead's Team; a second miss, or a first one nobody can take, goes to the
// Team lead. Reads current state on every run, never "since the last run", so a run missed while
// the server restarted is caught up by the next one (spike S9).
import { gql, LEAD_STAGES, localTime, managerIds, memberName, notify, type Team } from './crm';
import { giveLead, LEAD_FIELDS, pickFromTeam, ruleTeam, type Lead } from './lead-routing';

type MissedLead = Lead & { firstContactDueAt: string; owner: { name: { firstName: string; lastName: string } } | null };

/** The deadline was missed: the Lead is Late for good (Phase 1b spec 5.8), whoever calls in the end. */
const MISSED = { reassignedOnce: true, firstContactResult: 'LATE' };

const who = (lead: MissedLead) => (lead.owner ? memberName({ member: lead.owner }) : 'người phụ trách');

async function update(id: string, data: Record<string, unknown>) {
  await gql('mutation($id: UUID!, $data: OpportunityUpdateInput!) { updateOpportunity(id: $id, data: $data) { id } }', { id, data });
}

/** The Lead goes to its Team lead, with no further deadline; or, with no Team lead, every Manager is told. */
async function toTeamLead(lead: MissedLead, team: Team | undefined, now: Date, why: string): Promise<string> {
  if (team?.leadId) {
    await update(lead.id, { ownerId: team.leadId, firstContactDueAt: null, nextActionAt: now.toISOString(), ...MISSED });
    await notify({
      title: `Quá hạn gọi lần đầu: ${lead.name}`,
      body: `${why} Cơ hội này nay thuộc về bạn: hãy gọi khách hàng hoặc giao cho người có thể gọi.`,
      assigneeIds: [team.leadId],
      target: { opportunityId: lead.id },
    });
    return 'to-team-lead';
  }
  await update(lead.id, { firstContactDueAt: null, ...MISSED });
  await notify({
    title: `Quá hạn gọi lần đầu: ${lead.name}`,
    body: `${why} Nhóm chưa có Trưởng nhóm nên cơ hội vẫn thuộc về ${who(lead)}. Hãy tự phân công lại.`,
    assigneeIds: await managerIds(),
    target: { opportunityId: lead.id },
  });
  return 'to-managers';
}

async function handle(lead: MissedLead, now: Date): Promise<string> {
  const team = await ruleTeam(lead);
  const missed = `"${lead.name}" phải được gọi lần đầu trước ${localTime(lead.firstContactDueAt)} nhưng ${who(lead)} chưa ghi lại cuộc gọi nào.`;
  if (lead.reassignedOnce) return toTeamLead(lead, team, now, `${missed} Cơ hội này đã được chuyển người một lần.`);

  const picked = team ? await pickFromTeam(team, lead.ownerId) : undefined;
  if (!team || !picked) return toTeamLead(lead, team, now, `${missed} Không còn ai khác trong nhóm nhận được.`);

  const due = await giveLead(lead, picked, now, MISSED);
  if (team.leadId) {
    await notify({
      title: `Đã chuyển người phụ trách: ${lead.name}`,
      body: `${missed} Người phụ trách mới là ${memberName(picked)}${due ? `, phải gọi lần đầu trước ${localTime(due)}` : ''}.`,
      assigneeIds: [team.leadId],
      target: { opportunityId: lead.id },
    });
  }
  return 'reassigned';
}

export async function scanMissedFirstContacts(now = new Date()): Promise<Record<string, number>> {
  const answer = await gql(
    `query($now: DateTime) { opportunities(filter: { stage: { in: [${LEAD_STAGES.join(', ')}] }, firstContactDueAt: { lt: $now } }, first: 200, orderBy: [{ firstContactDueAt: AscNullsLast }]) {
      edges { node { ${LEAD_FIELDS} firstContactDueAt owner { name { firstName lastName } } } } } }`,
    { now: now.toISOString() },
  );
  const tally: Record<string, number> = {};
  for (const { node } of answer.opportunities.edges as { node: MissedLead }[]) {
    // One Lead failing (a deleted Team, a bad calendar) must not stop the others.
    const outcome = await handle(node, now).catch((error: Error) => {
      console.error(`missed-first-contact: Lead ${node.id} failed: ${error.message}`);
      return 'failed';
    });
    tally[outcome] = (tally[outcome] ?? 0) + 1;
  }
  return tally;
}
