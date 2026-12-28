import { defineLogicFunction } from 'twenty-sdk/define';
import { CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER } from '../objects/contact-attempt.object';
import { recordOutcome } from './record-outcome';

// Applies a recorded Contact attempt's outcome to its Opportunity (spec 5.3). Staff record an
// attempt on the Opportunity page; this runs as the App, so it can move the stage (spike S10).
export default defineLogicFunction({
  universalIdentifier: '0b5c71bf-66b0-493a-83ec-32b426334e10',
  name: 'record-outcome',
  description: "Applies a Contact attempt's outcome to its Opportunity (spec 5.3)",
  timeoutSeconds: 60,
  handler: (event: { recordId: string; workspaceMemberId?: string | null }) => recordOutcome(event.recordId, event.workspaceMemberId ?? null),
  eventTriggerSettings: { on: 'recordEvent', objectUniversalIdentifier: CONTACT_ATTEMPT_UNIVERSAL_IDENTIFIER, action: 'created' },
  onJobFailure: (failure: { payload: unknown; error: { message: string } }) =>
    console.error(`record-outcome failed for ${JSON.stringify(failure.payload).slice(0, 200)}: ${failure.error.message}`),
} as any);
