// The rules of entering a Lead by hand and referring a customer (Phase 1b spec 5.2, 5.4). Pure, no
// imports, so its tests run on Node directly.

export type StaffRole = 'Admin' | 'Manager' | 'Sales' | 'Service';

/** Managers may name an owner, or leave the Lead to be routed. */
export const picksOwner = (role: StaffRole) => role === 'Manager' || role === 'Admin';

/** Who may enter a Lead by hand. Service staff refer a customer instead. */
export const mayEnterLead = (role: StaffRole) => role === 'Sales' || picksOwner(role);

/**
 * Who gets a Lead entered by hand: an officer's own Lead is always theirs, whatever the request
 * says; a manager's goes to whom they picked, or is routed (undefined).
 */
export const ownerFor = (staff: { id: string; role: StaffRole }, picked?: string | null): string | undefined =>
  picksOwner(staff.role) ? picked || undefined : staff.id;

/** An Idempotency-Key for a form: repeating the same form is one Lead, and never another member's. */
export const requestKey = (memberId: string, requestId: string) => `crm-form:${memberId}:${requestId}`;
export const isRequestId = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f-]{16,36}$/.test(value);

const FIELD_LABELS: Record<string, string> = {
  fullName: 'họ tên',
  phone: 'số điện thoại',
  productType: 'sản phẩm',
  source: 'nguồn',
  amount: 'số tiền',
  note: 'ghi chú',
  referralReason: 'lý do giới thiệu',
};

/** What staff read when the facade refuses a Lead. */
export function refusalText(code: string | undefined, field: string | undefined): string {
  if (code === 'VALIDATION_FAILED' && field === 'phone') return 'Số điện thoại không hợp lệ. Hãy nhập số Việt Nam, ví dụ 0912 345 678.';
  if (code === 'VALIDATION_FAILED') return `Hãy kiểm tra lại ${FIELD_LABELS[field ?? ''] ?? 'thông tin đã nhập'}.`;
  if (code === 'IDEMPOTENCY_CONFLICT') return 'Biểu mẫu này đã được lưu một lần với nội dung khác. Hãy xem danh sách khách tiềm năng trước khi nhập lại.';
  if (code === 'PERSON_NOT_RESOLVED') return 'Không tìm thấy khách hàng này.';
  return 'Chưa lưu được vì hệ thống đang bận. Hãy bấm lưu lần nữa: khách tiềm năng sẽ không bị tạo hai lần.';
}
