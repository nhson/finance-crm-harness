import { CommandMenuItemAvailabilityType, defineCommandMenuItem, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { MOVE_STAGE_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER } from './move-stage.front-component';

// The Move stage button, pinned on an Opportunity (spec 5.4).
export default defineCommandMenuItem({
  universalIdentifier: 'a38713bd-2b7f-4f74-88a9-4c688950df8e',
  label: 'Move stage',
  icon: 'IconArrowRight',
  isPinned: true,
  availabilityType: CommandMenuItemAvailabilityType.RECORD_SELECTION,
  availabilityObjectUniversalIdentifier: STD.opportunity.universalIdentifier,
  frontComponentUniversalIdentifier: MOVE_STAGE_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
} as any);
