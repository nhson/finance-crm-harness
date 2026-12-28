import { defineLogicFunction } from 'twenty-sdk/define';
import { WORK_ORDER_UNIVERSAL_IDENTIFIER } from '../objects/work-order.object';
import { routeWorkOrder } from './work-orders';

// A Work order added in a table, without the form. One raised by the form already has its deadline.
export default defineLogicFunction({
  universalIdentifier: '39760907-66cd-4ea6-9971-24bb81ad4231',
  name: 'route-new-work-order',
  description: 'Gives a Work order added on screen its Team, owner and deadline (Phase 1b spec 5.6)',
  timeoutSeconds: 60,
  handler: (event: { recordId: string }) => routeWorkOrder(event.recordId),
  eventTriggerSettings: { on: 'recordEvent', objectUniversalIdentifier: WORK_ORDER_UNIVERSAL_IDENTIFIER, action: 'created' },
  onJobFailure: (failure: { payload: unknown; error: { message: string } }) =>
    console.error(`route-new-work-order failed for ${JSON.stringify(failure.payload).slice(0, 200)}: ${failure.error.message}`),
} as any);
