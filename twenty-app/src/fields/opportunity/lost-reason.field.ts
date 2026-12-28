import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { LOST_REASON_LABELS } from '../../logic/labels';

// Why the Opportunity was lost. Placeholder values for the sales manager to confirm.
export default defineField({
  universalIdentifier: '97e3c8f9-5e1b-41b7-8ccf-6a0979767b41',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'lostReason',
  label: 'Lost reason',
  type: FieldType.SELECT,
  options: [
    { id: '7288afff-9973-438f-8c75-38fc59f5ce09', value: 'NOT_INTERESTED', label: LOST_REASON_LABELS.NOT_INTERESTED, position: 0, color: 'gray' },
    { id: '84f6b20d-01ab-4621-a974-41cf4fb4accf', value: 'UNREACHABLE', label: LOST_REASON_LABELS.UNREACHABLE, position: 1, color: 'gray' },
    { id: '448981dc-aa9d-4614-9d22-4b3ac09f0958', value: 'CHOSE_COMPETITOR', label: LOST_REASON_LABELS.CHOSE_COMPETITOR, position: 2, color: 'gray' },
    { id: 'b2fdb5ac-6b0a-4a6b-8e95-d30345f2dfcb', value: 'NOT_ELIGIBLE', label: LOST_REASON_LABELS.NOT_ELIGIBLE, position: 3, color: 'gray' },
    { id: '216a32ba-50b8-48de-9f8a-58889eceeb3d', value: 'OTHER', label: LOST_REASON_LABELS.OTHER, position: 4, color: 'gray' },
  ],
});
