import { defineLogicFunction } from 'twenty-sdk/define';
import { CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER } from '../objects/checklist-item.object';
import { syncChecklistComplete } from './checklist';

type ItemEvent = { recordId: string; properties?: { before?: { opportunityId?: string | null }; after?: { opportunityId?: string | null } } };

// Keeps an Opportunity's checklistComplete in step with its Checklist (spec 5.6): any change to an
// item (ticked, unticked, added, removed, moved to another deal) recounts the deals it touches.
export default defineLogicFunction({
  universalIdentifier: '6f4b79f4-b2b7-4fda-835f-dbe7910010bd',
  name: 'checklist-complete',
  description: "Sets an Opportunity's checklistComplete from its Checklist items (spec 5.6)",
  timeoutSeconds: 60,
  handler: async (event: ItemEvent) => {
    const dealIds = new Set([event.properties?.before?.opportunityId, event.properties?.after?.opportunityId].filter((id): id is string => !!id));
    const results: Record<string, unknown> = {};
    for (const id of dealIds) results[id] = await syncChecklistComplete(id);
    return results;
  },
  eventTriggerSettings: { on: 'recordEvent', objectUniversalIdentifier: CHECKLIST_ITEM_UNIVERSAL_IDENTIFIER, action: '*' },
  onJobFailure: (failure: { payload: unknown; error: { message: string } }) =>
    console.error(`checklist-complete failed for ${JSON.stringify(failure.payload).slice(0, 200)}: ${failure.error.message}`),
} as any);
