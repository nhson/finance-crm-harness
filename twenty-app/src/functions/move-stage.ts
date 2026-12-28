// Move stage (Phase 1a spec 5.4, ADR 0012): the only way staff change an Opportunity's stage, which
// is read-only for them. The person's own access reads the deal and writes the values the move asks
// for (or its name, unchanged), which proves they may edit it; the App writes the stage, since staff cannot (spike S10), and
// a Note records who moved it, since Twenty credits the App with the change.
import { STAGE_LABELS } from '../logic/labels';
import { missingForStage, type RequiredField } from '../logic/stage-rules';
import { STAGE_TIME_FIELDS, stageTimes, type StageHistory } from '../logic/stage-times';
import { gql, noteStageMove } from './crm';
import { freeAccountsOf, releaseAccount } from './funded';
import { callingManager, currentMember, personGql } from './staff';

export type MoveStageRequest = {
  opportunityId: string;
  stage: string;
  productType?: string | null;
  /** Whole VND. */
  amount?: number | null;
  lostReason?: string | null;
  /** The loan or card the deal ended in: needed for Funded, which only managers may choose (ADR 0020). */
  financialAccountId?: string | null;
};
export type MoveStageAnswer =
  | { status: 200; body: { stage: string } }
  | { status: 400 | 403 | 404; body: { error: string } }
  | { status: 422; body: { error: string; missing: (RequiredField | 'financialAccountId')[] } };

const LABELS: Record<RequiredField, string> = { productType: 'loại sản phẩm', amount: 'số tiền', lostReason: 'lý do không thành công' };

export async function moveStage(request: MoveStageRequest): Promise<MoveStageAnswer> {
  if (!request?.opportunityId || !request.stage || !STAGE_LABELS[request.stage]) {
    return { status: 400, body: { error: 'Hãy gửi cơ hội và giai đoạn cần chuyển đến.' } };
  }
  let deal: (StageHistory & { id: string; name: string; stage: string; productType: string | null; amount: { amountMicros: number | null } | null; lostReason: string | null; pointOfContactId: string | null }) | undefined;
  try {
    const answer = await personGql(
      `query($id: UUID!) { opportunities(filter: { id: { eq: $id } }) { edges { node { id name stage productType amount { amountMicros } lostReason pointOfContactId ${STAGE_TIME_FIELDS} } } } }`,
      { id: request.opportunityId },
    );
    deal = answer.opportunities.edges[0]?.node;
  } catch {
    return { status: 403, body: { error: 'Bạn không được xử lý cơ hội này.' } };
  }
  if (!deal) return { status: 404, body: { error: 'Không tìm thấy cơ hội này.' } };
  if (deal.stage === request.stage) return { status: 200, body: { stage: deal.stage } };
  const funding = request.stage === 'FUNDED';
  if (funding && !(await callingManager())) {
    return { status: 403, body: { error: 'Chỉ quản lý được chọn Đã giải ngân. Cơ hội tự chuyển khi tài khoản mới của khách hàng có trong dữ liệu hằng ngày.' } };
  }

  // The values sent with the move fill what the deal lacks.
  const given: Record<string, unknown> = {};
  if (request.productType) given.productType = request.productType;
  if (request.amount && request.amount > 0) given.amount = { amountMicros: request.amount * 1_000_000, currencyCode: 'VND' };
  if (request.lostReason) given.lostReason = request.lostReason;
  const missing = missingForStage(request.stage, {
    productType: request.productType || deal.productType,
    amountMicros: given.amount ? request.amount! * 1_000_000 : (deal.amount?.amountMicros ?? null),
    lostReason: request.lostReason || deal.lostReason,
  });
  if (missing.length) {
    return {
      status: 422,
      body: { error: `Hãy nhập ${missing.map((f) => LABELS[f]).join(' và ')} trước khi chuyển sang ${STAGE_LABELS[request.stage]}.`, missing },
    };
  }

  if (funding) {
    const productType = request.productType || deal.productType;
    const account = (await freeAccountsOf(deal.pointOfContactId)).find((a) => a.id === request.financialAccountId);
    if (!account || account.productType !== productType) {
      return {
        status: 422,
        body: { error: 'Hãy chọn một tài khoản của khách hàng này, cùng loại sản phẩm và chưa gắn với cơ hội đã giải ngân nào.', missing: ['financialAccountId'] },
      };
    }
  }

  // Always written as the person, so the move needs their right to edit the deal, not only to read
  // it: with nothing to fill in, the name is written back unchanged.
  try {
    await personGql('mutation($id: UUID!, $data: OpportunityUpdateInput!) { updateOpportunity(id: $id, data: $data) { id } }', {
      id: deal.id,
      data: Object.keys(given).length ? given : { name: deal.name },
    });
  } catch {
    return { status: 403, body: { error: 'Bạn không được sửa cơ hội này.' } };
  }
  if (funding) await releaseAccount(request.financialAccountId!, deal.id);
  await gql('mutation($id: UUID!, $data: OpportunityUpdateInput!) { updateOpportunity(id: $id, data: $data) { id } }', {
    id: deal.id,
    data: { stage: request.stage, ...stageTimes(deal.stage, request.stage, deal, new Date()), ...(funding ? { financialAccountId: request.financialAccountId, fundingReviewAsked: false } : {}) },
  });

  await noteStageMove(deal.id, deal.stage, request.stage, `${(await currentMember())?.name ?? 'một nhân viên'} đã chuyển bằng nút Chuyển giai đoạn.`);
  return { status: 200, body: { stage: request.stage } };
}
