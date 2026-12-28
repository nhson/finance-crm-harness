import { defineLogicFunction, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { assignLead, readLead, stampFirstAssigned } from './lead-routing';

// Routes every new Lead (spec 5.1): an Opportunity created in New with no owner, by the facade or
// on screen. One created with an owner keeps it, and an imported one waits in the Import pool.
const handler = async (event: { recordId: string; properties: { after: { stage?: string; ownerId?: string | null; firstAssignedAt?: string | null; createdAt?: string } } }) => {
  const { after } = event.properties;
  // Created with an owner: only the time of its first assignment is missing.
  if (after.ownerId && !after.firstAssignedAt) return stampFirstAssigned(event.recordId, after.createdAt ?? new Date().toISOString());
  if (after.stage !== 'NEW' || after.ownerId) return { outcome: 'skipped' };
  // Read again: someone may have assigned it since the event.
  const lead = await readLead(event.recordId);
  if (!lead || lead.stage !== 'NEW' || lead.ownerId || lead.inImportPool) return { outcome: 'skipped' };
  return assignLead(lead);
};

export default defineLogicFunction({
  universalIdentifier: '68aa7cc3-fb25-45cb-924a-a17296c8e83a',
  name: 'route-new-lead',
  description: 'Routes a new Lead to a Team member and sets its first-contact deadline (spec 5.1)',
  timeoutSeconds: 60,
  handler,
  eventTriggerSettings: { on: 'recordEvent', objectUniversalIdentifier: STD.opportunity.universalIdentifier, action: 'created' },
  // A failed run is otherwise silent (spike S9): log it where the worker's logs show it.
  onJobFailure: (failure: { payload: unknown; error: { message: string } }) => console.error(`route-new-lead failed for ${JSON.stringify(failure.payload).slice(0, 200)}: ${failure.error.message}`),
} as any);
