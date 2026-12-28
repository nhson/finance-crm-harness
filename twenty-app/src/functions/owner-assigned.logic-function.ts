import { defineLogicFunction, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { stampFirstAssigned } from './lead-routing';

// Notes when a person gives a Lead its first owner on screen (Phase 1b spec 4.2, 5.8). Routing and the
// Import pool write firstAssignedAt themselves, with the owner, so nothing is left to do for them.
export default defineLogicFunction({
  universalIdentifier: '48437207-1324-4804-a47d-29f91ffca376',
  name: 'owner-assigned',
  description: 'Records when a Lead first got an owner by hand (Phase 1b spec 5.8)',
  timeoutSeconds: 30,
  handler: async (event: { recordId: string; properties: { before?: { ownerId?: string | null }; after: { ownerId?: string | null; firstAssignedAt?: string | null; updatedAt?: string } } }) => {
    const { before, after } = event.properties;
    // One that had an owner already was first assigned earlier, perhaps before times were kept.
    if (before?.ownerId || !after.ownerId || after.firstAssignedAt) return { outcome: 'skipped' };
    return stampFirstAssigned(event.recordId, after.updatedAt ?? new Date().toISOString());
  },
  eventTriggerSettings: {
    on: 'recordEvent',
    objectUniversalIdentifier: STD.opportunity.universalIdentifier,
    action: 'updated',
    watchedFieldUniversalIdentifiers: [STD.opportunity.fields.owner.universalIdentifier],
  },
  onJobFailure: (failure: { payload: unknown; error: { message: string } }) =>
    console.error(`owner-assigned failed for ${JSON.stringify(failure.payload).slice(0, 200)}: ${failure.error.message}`),
} as any);
