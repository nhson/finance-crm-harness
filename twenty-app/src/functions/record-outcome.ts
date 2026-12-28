// Recording a Contact attempt (Phase 1a spec 5.3): its outcome's effect on the Opportunity
// (logic/outcomes.ts), the callback Task, and the attempt's title and agent.
import { OUTCOME_LABELS } from '../logic/labels';
import { firstContact, type FirstContact } from '../logic/first-contact';
import { isReached, outcomeEffect, type Outcome } from '../logic/outcomes';
import { STAGE_TIME_FIELDS, stageTimes, type StageHistory } from '../logic/stage-times';
import { gql, localTime, notify, workingTime } from './crm';

type Attempt = {
  id: string;
  outcome: Outcome | null;
  callbackAt: string | null;
  attemptedAt: string;
  agentId: string | null;
  reached: boolean | null;
  createdAt: string;
  opportunity: (FirstContact & StageHistory & { id: string; name: string; stage: string; failedAttempts: number | null; ownerId: string | null }) | null;
};

async function failedAttemptLimit(): Promise<number> {
  const answer = await gql('{ salesSettings(first: 1, orderBy: [{ createdAt: AscNullsLast }]) { edges { node { failedAttemptLimit } } } }');
  return answer.salesSettings.edges[0]?.node.failedAttemptLimit ?? 3;
}

/** What a deal's first Contact attempt adds: when, how long it took and whether in time. */
async function firstContactOf(attempt: Attempt, deal: NonNullable<Attempt['opportunity']>): Promise<Record<string, unknown>> {
  if (deal.firstContactAt) return {};
  // One recorded before these times were kept: this is not the first.
  const { contactAttempts } = await gql(
    'query($deal: UUID!, $id: UUID!, $before: DateTime) { contactAttempts(filter: { and: [{ opportunityId: { eq: $deal } }, { id: { neq: $id } }, { outcome: { is: NOT_NULL } }, { createdAt: { lt: $before } }] }) { totalCount } }',
    { deal: deal.id, id: attempt.id, before: attempt.createdAt },
  );
  if (contactAttempts.totalCount) return {};
  // Applying the outcome matters more than its minutes: a calendar with a mistake in it leaves them out.
  const time = await workingTime().catch((error: Error) => void console.error(`record-outcome: no first-contact minutes for ${deal.id}: ${error.message}`));
  return firstContact(deal, attempt.attemptedAt, time && ((from, to) => time.between(from, to) * 60));
}

export async function recordOutcome(attemptId: string, recordedBy: string | null): Promise<Record<string, unknown>> {
  const answer = await gql(
    `query($id: UUID!) { contactAttempts(filter: { id: { eq: $id } }) { edges { node {
      id outcome callbackAt attemptedAt agentId reached createdAt
      opportunity { id name stage failedAttempts ownerId firstAssignedAt firstContactAt firstContactDueAt firstContactResult ${STAGE_TIME_FIELDS} } } } } }`,
    { id: attemptId },
  );
  const attempt: Attempt | undefined = answer.contactAttempts.edges[0]?.node;
  if (!attempt?.outcome) return { outcome: 'skipped', reason: 'no outcome' };
  // Only the App sets it, last: this attempt has been applied (or came with the test data).
  if (attempt.reached !== null) return { outcome: 'skipped', reason: 'already applied' };

  const agentId = attempt.agentId ?? recordedBy;
  // The title is written last: an attempt with a title has been applied (the runbook says so).
  const markApplied = () =>
    gql('mutation($id: UUID!, $data: ContactAttemptUpdateInput!) { updateContactAttempt(id: $id, data: $data) { id } }', {
      id: attempt.id,
      data: { name: `${OUTCOME_LABELS[attempt.outcome!]} · ${localTime(attempt.attemptedAt)}`, reached: isReached(attempt.outcome!), ...(agentId ? { agentId } : {}) },
    });
  const deal = attempt.opportunity;
  if (!deal) {
    await markApplied();
    return { outcome: 'skipped', reason: 'no opportunity' };
  }

  const { update, task } = outcomeEffect(deal, { outcome: attempt.outcome, callbackAt: attempt.callbackAt }, await failedAttemptLimit());
  const data = { ...update, ...(await firstContactOf(attempt, deal)), ...(update.stage ? stageTimes(deal.stage, update.stage, deal, new Date()) : {}) };
  await gql('mutation($id: UUID!, $data: OpportunityUpdateInput!) { updateOpportunity(id: $id, data: $data) { id } }', { id: deal.id, data });

  const to = [deal.ownerId ?? agentId].filter((id): id is string => !!id);
  const target = { opportunityId: deal.id };
  if (task?.kind === 'callback') {
    await notify({ title: `Gọi lại: ${deal.name}`, body: `Khách hàng hẹn gọi lại lúc ${localTime(task.dueAt)}.`, assigneeIds: to, dueAt: new Date(task.dueAt), target });
  } else if (task?.kind === 'missing-callback-time') {
    await notify({ title: `Nhập giờ gọi lại: ${deal.name}`, body: 'Đã ghi kết quả Hẹn gọi lại nhưng chưa có giờ. Hãy sửa lần liên hệ và nhập "Gọi lại lúc", hoặc ghi một lần liên hệ mới.', assigneeIds: [agentId ?? to[0]].filter((id): id is string => !!id), target });
  } else if (task?.kind === 'move-to-qualified') {
    await notify({ title: `Chuyển sang Đủ điều kiện: ${deal.name}`, body: 'Khách hàng đủ điều kiện. Dùng nút Chuyển giai đoạn để chuyển cơ hội sang Đủ điều kiện; biểu mẫu sẽ hỏi loại sản phẩm và số tiền nếu còn thiếu.', assigneeIds: to, target });
  }
  await markApplied();
  return { outcome: attempt.outcome, update, task: task?.kind ?? null };
}
