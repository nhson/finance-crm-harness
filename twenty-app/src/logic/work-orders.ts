// Work orders (Phase 1b spec 5.6, ADR 0019; CS-36, CS-40): the moves allowed, the deadline, and which
// card requests are urgent. Pure; functions/work-orders.ts reads and writes. No imports, so its tests
// run on Node directly.

export type WorkOrderStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE' | 'CANCELLED';
export type WorkType = 'SYSTEM_CHANGE' | 'BLOCK_CARD';

/** Still to finish: a Case with one of these cannot be closed. */
export const OPEN_WORK_ORDER_STATUSES: WorkOrderStatus[] = ['OPEN', 'IN_PROGRESS'];

export const WORK_ORDER_MOVES: Record<WorkOrderStatus, WorkOrderStatus[]> = {
  OPEN: ['IN_PROGRESS', 'DONE', 'CANCELLED'],
  IN_PROGRESS: ['DONE', 'CANCELLED'],
  DONE: [],
  CANCELLED: [],
};

/** A card reported lost or stolen: it must be blocked, whatever the hour. */
export const isCardGone = (reason: string | null | undefined): boolean => reason === 'LOST' || reason === 'STOLEN';

/** The unique key of a Case's urgent Work order, so there is never a second one. */
export const urgentKey = (caseId: string) => `block-card:${caseId}`;

export type WorkOrderHours = { workOrderHours: number; urgentHours: number };
/** Used where the Service setting has no figure: a lost card must have a deadline all the same. */
export const DEFAULT_HOURS: WorkOrderHours = { workOrderHours: 8, urgentHours: 1 };

/** Working hours from `raisedAt`; for an urgent one, hours by the clock: nights, weekends and Holidays count. */
export const workOrderDueAt = (raisedAt: Date, urgent: boolean, hours: WorkOrderHours, addWorkingHours: (start: Date, hours: number) => Date): Date =>
  urgent ? new Date(raisedAt.getTime() + hours.urgentHours * 3_600_000) : addWorkingHours(raisedAt, hours.workOrderHours);

/** Whether an open Work order has just passed its deadline and nobody has been told. */
export const isNewlyOverdue = (w: { status: string; dueAt: string | null; overdue: boolean | null }, now: Date): boolean =>
  OPEN_WORK_ORDER_STATUSES.includes(w.status as WorkOrderStatus) && !w.overdue && !!w.dueAt && now.getTime() >= Date.parse(w.dueAt);
