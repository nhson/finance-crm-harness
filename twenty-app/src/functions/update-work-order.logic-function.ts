import { defineLogicFunction } from 'twenty-sdk/define';
import { updateWorkOrder, type UpdateRequest } from './work-orders';

// The server side of its button (Phase 1b spec 5.6): POST /s/update-work-order, signed in.
export default defineLogicFunction({
  universalIdentifier: '2e4f5dc4-c314-4050-8608-820d11f88910',
  name: 'update-work-order',
  description: 'Starts, finishes or cancels a Work order; the last one finished returns the Case (Phase 1b spec 5.6)',
  timeoutSeconds: 30,
  handler: async (event: { body: UpdateRequest | null }) => ({ __twentyHttpResponse: true, ...(await updateWorkOrder(event.body)) }),
  httpRouteTriggerSettings: { path: '/update-work-order', httpMethod: 'POST', isAuthRequired: true },
} as any);
