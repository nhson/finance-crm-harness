import { defineLogicFunction } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../objects/case.object';
import { readCase, routeCase } from './case-routing';

// Every new Case (spec 5.7), from the facade or on screen: its deadline, and a Team member if
// nobody owns it.
export default defineLogicFunction({
  universalIdentifier: 'c5879476-9fb8-413d-9b80-5c07d6a941d2',
  name: 'route-new-case',
  description: 'Sets a new Case\'s deadline and routes it to a Team member (spec 5.7)',
  timeoutSeconds: 60,
  handler: async (event: { recordId: string }) => {
    // Read again: someone may have assigned or closed it since the event.
    const c = await readCase(event.recordId);
    if (!c || c.status === 'CLOSED') return { outcome: 'skipped' };
    return routeCase(c);
  },
  eventTriggerSettings: { on: 'recordEvent', objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER, action: 'created' },
  onJobFailure: (failure: { payload: unknown; error: { message: string } }) =>
    console.error(`route-new-case failed for ${JSON.stringify(failure.payload).slice(0, 200)}: ${failure.error.message}`),
} as any);
