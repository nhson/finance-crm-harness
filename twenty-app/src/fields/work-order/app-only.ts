import { WORK_ORDER_FIELDS } from '../../objects/work-order.object';

// Work order fields only the App writes, read-only for staff: the status and result change through
// the Update work order button, the deadline comes from the Service setting (Phase 1b spec 5.6).
export const WORK_ORDER_APP_ONLY_FIELDS = [
  WORK_ORDER_FIELDS.urgent,
  WORK_ORDER_FIELDS.status,
  WORK_ORDER_FIELDS.result,
  WORK_ORDER_FIELDS.dueAt,
  WORK_ORDER_FIELDS.overdue,
  WORK_ORDER_FIELDS.finishedAt,
  WORK_ORDER_FIELDS.requestKey,
];
