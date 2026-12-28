import { CommandMenuItemAvailabilityType, defineCommandMenuItem, objectPermissions, pageType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { NEW_LEAD_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER } from './new-lead.front-component';

// The New lead button on the Opportunities lists (Phase 1b spec 5.2), for whoever may create one.
export default defineCommandMenuItem({
  universalIdentifier: '208482bb-c086-4eaa-b11a-b0599f6ba6eb',
  label: 'New lead',
  // Without a short label Twenty shows only the icon.
  shortLabel: 'New lead',
  icon: 'IconUserPlus',
  isPinned: true,
  availabilityType: CommandMenuItemAvailabilityType.GLOBAL_OBJECT_CONTEXT,
  availabilityObjectUniversalIdentifier: STD.opportunity.universalIdentifier,
  // Read by the build as an expression, so it must not be a string.
  conditionalAvailabilityExpression: pageType === 'INDEX_PAGE' && objectPermissions.canCreateObjectRecords,
  frontComponentUniversalIdentifier: NEW_LEAD_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
} as any);
