import { defineLogicFunction } from 'twenty-sdk/define';
import { fundingOptions } from './funded';

// Whether the caller may choose Funded, and the accounts to choose from: POST /s/funding-options.
export default defineLogicFunction({
  universalIdentifier: 'ebc4fafa-d02e-441a-b338-56b8a8cee8a0',
  name: 'funding-options',
  description: 'Tells the Move stage form whether to offer Funded, and with which accounts (Phase 1b spec 5.7)',
  timeoutSeconds: 30,
  handler: async (event: { body: { opportunityId?: string } | null }) => {
    const answer = await fundingOptions(event.body);
    return { __twentyHttpResponse: true, status: answer.status, body: answer.body };
  },
  httpRouteTriggerSettings: { path: '/funding-options', httpMethod: 'POST', isAuthRequired: true },
} as any);
