import { CommandMenuItemAvailabilityType, defineCommandMenuItem, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { REFER_TO_SALES_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER } from './refer-to-sales.front-component';

// The Refer to sales button, pinned on a Person (Phase 1b spec 5.4).
export default defineCommandMenuItem({
  universalIdentifier: '7490a045-de8d-44de-a938-1160e39b6964',
  label: 'Refer to sales',
  // Without a short label Twenty shows only the icon.
  shortLabel: 'Refer to sales',
  icon: 'IconUserShare',
  isPinned: true,
  availabilityType: CommandMenuItemAvailabilityType.RECORD_SELECTION,
  availabilityObjectUniversalIdentifier: STD.person.universalIdentifier,
  frontComponentUniversalIdentifier: REFER_TO_SALES_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
} as any);
