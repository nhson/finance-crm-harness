// The settings objects of spec 4.1 (ADR 0011): managers keep them up to date on screen; the
// workflows read them. Listed once, so every role grants them alike.
import { CASE_ROUTING_UNIVERSAL_IDENTIFIER } from './case-routing.object';
import { CHECKLIST_TEMPLATE_UNIVERSAL_IDENTIFIER } from './checklist-template.object';
import { DEADLINE_POLICY_UNIVERSAL_IDENTIFIER } from './deadline-policy.object';
import { HOLIDAY_UNIVERSAL_IDENTIFIER } from './holiday.object';
import { ROUTING_RULE_UNIVERSAL_IDENTIFIER } from './routing-rule.object';
import { SALES_SETTING_UNIVERSAL_IDENTIFIER } from './sales-setting.object';
import { SERVICE_SETTING_UNIVERSAL_IDENTIFIER } from './service-setting.object';
import { TEAM_MEMBERSHIP_UNIVERSAL_IDENTIFIER } from './team-membership.object';
import { TEAM_UNIVERSAL_IDENTIFIER } from './team.object';
import { WORKING_CALENDAR_UNIVERSAL_IDENTIFIER } from './working-calendar.object';

export const SETTINGS_OBJECT_UNIVERSAL_IDENTIFIERS = [
  TEAM_UNIVERSAL_IDENTIFIER,
  TEAM_MEMBERSHIP_UNIVERSAL_IDENTIFIER,
  ROUTING_RULE_UNIVERSAL_IDENTIFIER,
  CASE_ROUTING_UNIVERSAL_IDENTIFIER,
  DEADLINE_POLICY_UNIVERSAL_IDENTIFIER,
  WORKING_CALENDAR_UNIVERSAL_IDENTIFIER,
  HOLIDAY_UNIVERSAL_IDENTIFIER,
  CHECKLIST_TEMPLATE_UNIVERSAL_IDENTIFIER,
  SALES_SETTING_UNIVERSAL_IDENTIFIER,
  SERVICE_SETTING_UNIVERSAL_IDENTIFIER,
];
