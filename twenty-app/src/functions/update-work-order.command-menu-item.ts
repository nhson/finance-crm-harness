import { CommandMenuItemAvailabilityType, defineCommandMenuItem } from 'twenty-sdk/define';
import { WORK_ORDER_UNIVERSAL_IDENTIFIER } from '../objects/work-order.object';
import { UPDATE_WORK_ORDER_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER } from './update-work-order.front-component';

// The Update work order button, pinned on a Work order (Phase 1b spec 5.6).
export default defineCommandMenuItem({
  universalIdentifier: 'e13a1eb6-8bb2-4225-933e-b3f6abc352b6',
  label: 'Update work order',
  // Without a short label Twenty shows only the icon.
  shortLabel: 'Update work order',
  icon: 'IconProgressCheck',
  isPinned: true,
  availabilityType: CommandMenuItemAvailabilityType.RECORD_SELECTION,
  availabilityObjectUniversalIdentifier: WORK_ORDER_UNIVERSAL_IDENTIFIER,
  frontComponentUniversalIdentifier: UPDATE_WORK_ORDER_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
} as any);
