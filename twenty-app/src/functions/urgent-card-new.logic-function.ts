import { defineLogicFunction } from 'twenty-sdk/define';
import { CASE_UNIVERSAL_IDENTIFIER } from '../objects/case.object';
import { raiseUrgent } from './work-orders';

// A new Case marked Lost or Stolen, from the facade or on screen (CS-40).
export default defineLogicFunction({
  universalIdentifier: '63d4b003-dd36-4b6b-a30d-12f3d7827f33',
  name: 'urgent-card-new',
  description: 'Raises an urgent Work order for a new Case marked Lost or Stolen (Phase 1b spec 5.6)',
  timeoutSeconds: 60,
  handler: (event: { recordId: string }) => raiseUrgent(event.recordId),
  eventTriggerSettings: { on: 'recordEvent', objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER, action: 'created' },
  onJobFailure: (failure: { payload: unknown; error: { message: string } }) =>
    console.error(`urgent-card-new failed for ${JSON.stringify(failure.payload).slice(0, 200)}: ${failure.error.message}`),
} as any);
