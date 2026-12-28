import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// Set when a Lead was reassigned automatically for a missed first contact (spec 4.3, 5.2): a second
// miss goes to the Team lead instead of another member.
export default defineField({
  universalIdentifier: '4d31bd0a-3d77-4300-893e-ca3238b81be4',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'reassignedOnce',
  label: 'Reassigned once',
  type: FieldType.BOOLEAN,
  icon: 'IconArrowsExchange',
  defaultValue: false,
});
