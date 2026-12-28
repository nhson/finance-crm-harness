import { defineLogicFunction } from 'twenty-sdk/define';
import { newLeadOptions } from './enter-lead';

// Whether the caller may enter a Lead, and whom a manager may give it to: GET /s/new-lead-options.
export default defineLogicFunction({
  universalIdentifier: '468dc6ce-feda-46a9-b127-7b9e0da511f7',
  name: 'new-lead-options',
  description: 'Says who may enter a Lead and who may own it (Phase 1b spec 5.2)',
  timeoutSeconds: 60,
  handler: async () => {
    const answer = await newLeadOptions();
    return { __twentyHttpResponse: true, status: answer.status, body: answer.body };
  },
  httpRouteTriggerSettings: { path: '/new-lead-options', httpMethod: 'GET', isAuthRequired: true },
} as any);
