import { defineLogicFunction } from 'twenty-sdk/define';
import { referToSales, type ReferralRequest } from './enter-lead';

// The Refer to sales form's server side (Phase 1b spec 5.4): POST /s/refer-to-sales, signed in.
export default defineLogicFunction({
  universalIdentifier: 'a965feea-765b-4fb9-856e-4089aff05195',
  name: 'refer-to-sales',
  description: 'Creates a Lead for a customer referred to sales, through the facade (Phase 1b spec 5.4)',
  timeoutSeconds: 60,
  handler: async (event: { body: ReferralRequest | null }) => {
    const answer = await referToSales(event.body);
    return { __twentyHttpResponse: true, status: answer.status, body: answer.body };
  },
  httpRouteTriggerSettings: { path: '/refer-to-sales', httpMethod: 'POST', isAuthRequired: true },
} as any);
