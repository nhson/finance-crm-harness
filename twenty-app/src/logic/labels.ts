// The Vietnamese wording of select values (ADR 0015). Twenty translates an App's labels per user
// (locales/vi-VN.json) but has one label per select option for everyone, so these are Vietnamese
// for everyone, here and in the Tasks and Notes the App writes. Pure, no imports.
// The stage options themselves are set by scripts/lib/standard-settings.mjs; a test keeps the two equal.

export const STAGE_LABELS: Record<string, string> = {
  NEW: 'Mới',
  CONTACTED: 'Đã liên hệ',
  QUALIFIED: 'Đủ điều kiện',
  APPLICATION: 'Nộp hồ sơ',
  IN_ASSESSMENT: 'Đang thẩm định',
  APPROVED: 'Đã duyệt',
  DECLINED: 'Bị từ chối',
  FUNDED: 'Đã giải ngân',
  LOST: 'Không thành công',
};

export const PRODUCT_TYPE_LABELS = { LOAN: 'Khoản vay', CARD: 'Thẻ' };

export const LOST_REASON_LABELS = {
  NOT_INTERESTED: 'Không quan tâm',
  UNREACHABLE: 'Không liên lạc được',
  CHOSE_COMPETITOR: 'Chọn đơn vị khác',
  NOT_ELIGIBLE: 'Không đủ điều kiện',
  OTHER: 'Khác',
};

export const OUTCOME_LABELS = {
  NO_ANSWER: 'Không nghe máy',
  CALL_BACK: 'Hẹn gọi lại',
  NOT_INTERESTED: 'Không quan tâm',
  QUALIFIED: 'Đủ điều kiện',
  WRONG_NUMBER: 'Sai số',
};

export const FIRST_CONTACT_RESULT_LABELS = { WAITING: 'Chờ gọi', IN_TIME: 'Đúng hạn', LATE: 'Quá hạn' };

export const LEAD_SOURCE_LABELS = {
  WEB_FORM: 'Biểu mẫu web',
  HOTLINE: 'Tổng đài',
  REFERRAL: 'Được giới thiệu',
  PARTNER: 'Đối tác',
  WALK_IN: 'Khách đến trực tiếp',
};

export const CASE_TYPE_LABELS = {
  ENQUIRY: 'Hỏi thông tin',
  REQUEST: 'Yêu cầu',
  CARD_REQUEST: 'Yêu cầu về thẻ',
  COMPLAINT: 'Khiếu nại',
  DISPUTE: 'Tranh chấp giao dịch',
  HARDSHIP: 'Khó khăn trả nợ',
};

export const CASE_STATUS_LABELS = {
  OPEN: 'Mới mở',
  IN_PROGRESS: 'Đang xử lý',
  WAITING_ON_CUSTOMER: 'Chờ khách hàng',
  WAITING_ON_BACK_OFFICE: 'Chờ bộ phận nghiệp vụ',
  CLOSED: 'Đã đóng',
};

// Placeholder resolutions and causes: the service manager's to replace (Phase 1b spec 9).
export const CASE_RESOLUTION_LABELS = {
  ANSWERED: 'Đã trả lời',
  FIXED: 'Đã khắc phục',
  REFERRED_TO_BACK_OFFICE: 'Đã chuyển bộ phận nghiệp vụ',
  NO_ACTION_NEEDED: 'Không cần xử lý',
};

export const CASE_CAUSE_LABELS = {
  CUSTOMER_QUESTION: 'Khách hỏi thông tin',
  PROCESS_ERROR: 'Lỗi quy trình',
  SYSTEM_ERROR: 'Lỗi hệ thống',
  STAFF_BEHAVIOUR: 'Thái độ nhân viên',
  OTHER: 'Khác',
};

export const CARD_REQUEST_REASON_LABELS = { LOST: 'Mất thẻ', STOLEN: 'Bị đánh cắp', OTHER: 'Khác' };

export const WORK_TYPE_LABELS = { SYSTEM_CHANGE: 'Thay đổi trên hệ thống', BLOCK_CARD: 'Khoá thẻ' };

export const WORK_ORDER_STATUS_LABELS = {
  OPEN: 'Mới',
  IN_PROGRESS: 'Đang làm',
  DONE: 'Hoàn thành',
  CANCELLED: 'Đã huỷ',
};

/** The label of a stored value, for a Task's text; the value itself when it has none. */
export const labelOf = (labels: Record<string, string>, value: string | null | undefined, none = 'không có') =>
  value ? (labels[value] ?? value) : none;
