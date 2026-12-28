import { defineLogicFunction } from 'twenty-sdk/define';
import { raiseWorkOrder, type RaiseRequest } from './work-orders';

// The server side of its button (Phase 1b spec 5.6): POST /s/raise-work-order, signed in.
export default defineLogicFunction({
  universalIdentifier: 'a7e8d310-beb6-4159-a4db-04ec6a07caa2',
  name: 'raise-work-order',
  description: 'Raises a Work order on a Case and routes it to its Team (Phase 1b spec 5.6)',
  timeoutSeconds: 30,
  handler: async (event: { body: RaiseRequest | null }) => ({ __twentyHttpResponse: true, ...(await raiseWorkOrder(event.body)) }),
  httpRouteTriggerSettings: { path: '/raise-work-order', httpMethod: 'POST', isAuthRequired: true },
} as any);
