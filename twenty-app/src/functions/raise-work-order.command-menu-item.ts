import { CommandMenuItemAvailabilityType, defineCommandMenuItem } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../objects/case.object';
import { RAISE_WORK_ORDER_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER } from './raise-work-order.front-component';

// The Raise work order button, pinned on a Case (Phase 1b spec 5.6).
export default defineCommandMenuItem({
  universalIdentifier: '8cfdc421-5d85-48e5-8372-3df45763bf6c',
  label: 'Raise work order',
  // Without a short label Twenty shows only the icon.
  shortLabel: 'Raise work order',
  icon: 'IconTool',
  isPinned: true,
  availabilityType: CommandMenuItemAvailabilityType.RECORD_SELECTION,
  availabilityObjectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER,
  frontComponentUniversalIdentifier: RAISE_WORK_ORDER_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
} as any);
