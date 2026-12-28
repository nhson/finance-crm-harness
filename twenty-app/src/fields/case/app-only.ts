import { CASE_FIELDS } from '../../objects/case.object';
import { CASE_CARD_NOT_BLOCKED_FIELD_UNIVERSAL_IDENTIFIER } from './card-not-blocked.field';
import { CASE_CLOCK_STARTED_AT_FIELD_UNIVERSAL_IDENTIFIER } from './clock-started-at.field';
import { CASE_CLOSED_IN_TIME_FIELD_UNIVERSAL_IDENTIFIER } from './closed-in-time.field';
import { CASE_DUE_AT_FIELD_UNIVERSAL_IDENTIFIER } from './due-at.field';
import { CASE_OVERDUE_FIELD_UNIVERSAL_IDENTIFIER } from './overdue.field';
import { CASE_PAUSED_AT_FIELD_UNIVERSAL_IDENTIFIER } from './paused-at.field';
import { CASE_PAUSED_MINUTES_FIELD_UNIVERSAL_IDENTIFIER } from './paused-minutes.field';
import { CASE_REOPENED_COUNT_FIELD_UNIVERSAL_IDENTIFIER } from './reopened-count.field';
import { CASE_WARNED_FIELD_UNIVERSAL_IDENTIFIER } from './warned.field';

// Case fields only the App writes, read-only for staff. The deadline comes from the Deadline policy,
// and the flags record what the App has done (Phase 1a spec 5.7). The status and what closing records
// change through the Change status button (Phase 1b spec 5.5, ADR 0018).
export const CASE_APP_ONLY_FIELDS = [
  CASE_DUE_AT_FIELD_UNIVERSAL_IDENTIFIER,
  CASE_WARNED_FIELD_UNIVERSAL_IDENTIFIER,
  CASE_OVERDUE_FIELD_UNIVERSAL_IDENTIFIER,
  CASE_FIELDS.status,
  CASE_FIELDS.resolution,
  CASE_FIELDS.cause,
  CASE_FIELDS.closedAt,
  CASE_PAUSED_AT_FIELD_UNIVERSAL_IDENTIFIER,
  CASE_PAUSED_MINUTES_FIELD_UNIVERSAL_IDENTIFIER,
  CASE_CLOCK_STARTED_AT_FIELD_UNIVERSAL_IDENTIFIER,
  CASE_CLOSED_IN_TIME_FIELD_UNIVERSAL_IDENTIFIER,
  CASE_REOPENED_COUNT_FIELD_UNIVERSAL_IDENTIFIER,
  CASE_CARD_NOT_BLOCKED_FIELD_UNIVERSAL_IDENTIFIER,
];
