import { defineLogicFunction } from 'twenty-sdk/define';
import { CASE_CARD_REQUEST_REASON_FIELD_UNIVERSAL_IDENTIFIER } from '../fields/case/card-request-reason.field';
import { CASE_UNIVERSAL_IDENTIFIER } from '../objects/case.object';
import { raiseUrgent } from './work-orders';

// A Case marked Lost or Stolen later on; runs only when that field changes (CS-40).
export default defineLogicFunction({
  universalIdentifier: 'e5fca013-4a27-4fe3-a9a7-6b33de0f6aaa',
  name: 'urgent-card-marked',
  description: 'Raises an urgent Work order when a Case is marked Lost or Stolen (Phase 1b spec 5.6)',
  timeoutSeconds: 60,
  handler: (event: { recordId: string }) => raiseUrgent(event.recordId),
  eventTriggerSettings: { on: 'recordEvent', objectUniversalIdentifier: CASE_UNIVERSAL_IDENTIFIER, action: 'updated', watchedFieldUniversalIdentifiers: [CASE_CARD_REQUEST_REASON_FIELD_UNIVERSAL_IDENTIFIER] },
  onJobFailure: (failure: { payload: unknown; error: { message: string } }) =>
    console.error(`urgent-card-marked failed for ${JSON.stringify(failure.payload).slice(0, 200)}: ${failure.error.message}`),
} as any);
