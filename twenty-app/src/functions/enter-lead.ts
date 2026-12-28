// Leads that staff enter by hand (Phase 1b spec 5.2, SA-11) or refer from a customer's page (5.4,
// SA-14). Both go through the facade (ADR 0016). Who enters or refers comes from the sign-in, never
// from the request.
import { assignment } from '../logic/first-contact';
import { isRequestId, mayEnterLead, ownerFor, picksOwner, refusalText, requestKey } from '../logic/enter-lead';
import { gql } from './crm';
import { postLead, type FacadeLead } from './facade';
import { firstContactDue } from './lead-routing';
import { currentStaff, personGql, possibleOwners, type Member } from './staff';

export type EnterLeadAnswer =
  | { status: 200; body: { outcome: 'created'; opportunityId: string; routed: boolean } }
  | { status: 200; body: { outcome: 'matched'; opportunityId: string; message: string } }
  | { status: 400 | 403 | 404 | 422 | 503; body: { error: string } };

const refuse = (status: 400 | 403 | 404 | 422 | 503, error: string): EnterLeadAnswer => ({ status, body: { error } });

export type NewLeadRequest = {
  requestId: string;
  fullName: string;
  phone: string;
  productType: string;
  source: string;
  amount?: number | null;
  note?: string | null;
  /** Managers only; ignored from anyone else. */
  ownerId?: string | null;
};

/** What the New lead form needs to know about who opened it. */
export async function newLeadOptions(): Promise<{ status: 200; body: { mayEnter: boolean; owners: Member[] } }> {
  const staff = await currentStaff();
  const mayEnter = !!staff && mayEnterLead(staff.role);
  return { status: 200, body: { mayEnter, owners: staff && picksOwner(staff.role) ? await possibleOwners() : [] } };
}

export async function newLead(request: NewLeadRequest | null): Promise<EnterLeadAnswer> {
  const staff = await currentStaff();
  if (!staff || !mayEnterLead(staff.role)) return refuse(403, 'Bạn không được nhập khách tiềm năng.');
  if (!request || !isRequestId(request.requestId)) return refuse(400, 'Hãy mở lại biểu mẫu.');
  const ownerId = ownerFor(staff, request.ownerId);
  if (ownerId && ownerId !== staff.id && !(await possibleOwners()).some((m) => m.id === ownerId)) {
    return refuse(422, 'Người phụ trách phải là nhân viên bán hàng hoặc quản lý.');
  }
  return submit(
    {
      fullName: request.fullName,
      phone: request.phone,
      productType: request.productType,
      source: request.source,
      ...(request.amount ? { amount: request.amount } : {}),
      ...(request.note?.trim() ? { note: request.note.trim() } : {}),
      ...(ownerId ? { ownerId } : {}),
    },
    requestKey(staff.id, request.requestId),
  );
}

export type ReferralRequest = { requestId: string; personId: string; productType: string; reason: string };

export async function referToSales(request: ReferralRequest | null): Promise<EnterLeadAnswer> {
  const staff = await currentStaff();
  if (!staff) return refuse(403, 'Bạn không được giới thiệu khách hàng.');
  if (!request?.personId || !isRequestId(request.requestId)) return refuse(400, 'Hãy mở lại biểu mẫu.');
  if (!request.reason?.trim()) return refuse(422, refusalText('VALIDATION_FAILED', 'referralReason'));

  // Read with the caller's own access: they can only refer a customer they may see.
  let person: { name: { firstName: string; lastName: string }; phones: { primaryPhoneNumber: string; primaryPhoneCallingCode: string } } | undefined;
  try {
    const answer = await personGql(
      'query($id: UUID!) { people(filter: { id: { eq: $id } }) { edges { node { name { firstName lastName } phones { primaryPhoneNumber primaryPhoneCallingCode } } } } }',
      { id: request.personId },
    );
    person = answer.people.edges[0]?.node;
  } catch {
    return refuse(403, 'Bạn không được xem khách hàng này.');
  }
  if (!person) return refuse(404, 'Không tìm thấy khách hàng này.');
  if (!person.phones?.primaryPhoneNumber) return refuse(422, 'Khách hàng chưa có số điện thoại. Hãy thêm số trước khi giới thiệu.');

  return submit(
    {
      personId: request.personId,
      fullName: [person.name.firstName, person.name.lastName].filter(Boolean).join(' '),
      phone: `${person.phones.primaryPhoneCallingCode || '+84'}${person.phones.primaryPhoneNumber}`,
      productType: request.productType,
      source: 'REFERRAL',
      referredById: staff.id,
      referralReason: request.reason.trim(),
    },
    requestKey(staff.id, request.requestId),
  );
}

async function submit(lead: FacadeLead, key: string): Promise<EnterLeadAnswer> {
  const answer = await postLead(lead, key);
  if (!answer.ok) {
    const status = answer.code === 'UPSTREAM_UNAVAILABLE' || answer.code === 'INTERNAL_ERROR' ? 503 : 422;
    return refuse(status, refusalText(answer.code, answer.field));
  }
  if (answer.match === 'matched') {
    return { status: 200, body: { outcome: 'matched', opportunityId: answer.opportunityId, message: await matchedMessage(answer.ownerId) } };
  }
  if (lead.ownerId) await startDeadline(answer.opportunityId, lead.source);
  return { status: 200, body: { outcome: 'created', opportunityId: answer.opportunityId, routed: !lead.ownerId } };
}

/** Routing leaves a Lead that has an owner alone, so its first-contact deadline starts here, once. */
async function startDeadline(opportunityId: string, source: string): Promise<void> {
  const { opportunities } = await gql('query($id: UUID!) { opportunities(filter: { id: { eq: $id } }) { edges { node { createdAt firstAssignedAt firstContactAt firstContactDueAt } } } }', { id: opportunityId });
  const lead = opportunities.edges[0]?.node;
  if (!lead || lead.firstContactDueAt) return;
  const due = (await firstContactDue(source, new Date(lead.createdAt)))?.toISOString();
  if (!due) return;
  await gql('mutation($id: UUID!, $data: OpportunityUpdateInput!) { updateOpportunity(id: $id, data: $data) { id } }', { id: opportunityId, data: { firstContactDueAt: due, nextActionAt: due, ...assignment({ ...lead, ownerId: null }, new Date(lead.createdAt), due) } });
}

async function matchedMessage(ownerId: string | null): Promise<string> {
  const text = 'Khách hàng đang có một cơ hội mở cho sản phẩm này';
  if (!ownerId) return `${text}, chưa có người phụ trách. Không tạo thêm.`;
  const { workspaceMembers } = await gql('query($id: UUID!) { workspaceMembers(filter: { id: { eq: $id } }) { edges { node { name { firstName lastName } } } } }', { id: ownerId });
  const name = workspaceMembers.edges[0]?.node.name;
  return `${text}, do ${name ? `${name.lastName} ${name.firstName}`.trim() : 'một nhân viên khác'} phụ trách. Không tạo thêm.`;
}
