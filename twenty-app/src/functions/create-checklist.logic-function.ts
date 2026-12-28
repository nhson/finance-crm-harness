import { defineLogicFunction, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { createChecklist } from './checklist';

// Creates the Checklist when an Opportunity's stage changes to Application (spec 5.6), whoever
// moved it: Move stage, or an admin on screen.
export default defineLogicFunction({
  universalIdentifier: '4c8a92a6-177d-4bd2-81a1-f5bf54d5f5fd',
  name: 'create-checklist',
  description: 'Creates the Checklist items for an Opportunity that reaches Application (spec 5.6)',
  timeoutSeconds: 60,
  handler: (event: { recordId: string; properties?: { after?: { stage?: string } } }) =>
    event.properties?.after?.stage && event.properties.after.stage !== 'APPLICATION'
      ? { outcome: 'skipped', reason: 'not at Application' }
      : createChecklist(event.recordId),
  eventTriggerSettings: {
    on: 'recordEvent',
    objectUniversalIdentifier: STD.opportunity.universalIdentifier,
    action: 'updated',
    watchedFieldUniversalIdentifiers: [STD.opportunity.fields.stage.universalIdentifier],
  },
  onJobFailure: (failure: { payload: unknown; error: { message: string } }) =>
    console.error(`create-checklist failed for ${JSON.stringify(failure.payload).slice(0, 200)}: ${failure.error.message}`),
} as any);
