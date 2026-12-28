import { CommandMenuItemAvailabilityType, defineCommandMenuItem } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../objects/case.object';
import { CHANGE_CASE_STATUS_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER } from './change-case-status.front-component';

// The Change status button, pinned on a Case (Phase 1b spec 5.5).
export default defineCommandMenuItem({
  universalIdentifier: '5eef659f-7451-4693-bd69-67d9fc297655',
  label: 'Change status',
  // Without a short label Twenty shows only the icon.
  shortLabel: 'Change status',
  icon: 'IconProgressCheck',
  isPinned: true,
  availabilityType: CommandMenuItemAvailabilityType.RECORD_SELECTION,
  availabilityObjectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  frontComponentUniversalIdentifier: CHANGE_CASE_STATUS_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
} as any);
