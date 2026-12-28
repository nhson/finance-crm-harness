import { defineLogicFunction } from 'twenty-sdk/define';
import { newLead, type NewLeadRequest } from './enter-lead';

// The New lead form's server side (Phase 1b spec 5.2): POST /s/new-lead, signed in.
export default defineLogicFunction({
  universalIdentifier: '7e36cbcc-b23d-471a-b558-71a1aced8d8c',
  name: 'new-lead',
  description: 'Creates a Lead entered by hand, through the facade (Phase 1b spec 5.2)',
  timeoutSeconds: 60,
  handler: async (event: { body: NewLeadRequest | null }) => {
    const answer = await newLead(event.body);
    return { __twentyHttpResponse: true, status: answer.status, body: answer.body };
  },
  httpRouteTriggerSettings: { path: '/new-lead', httpMethod: 'POST', isAuthRequired: true },
} as any);
