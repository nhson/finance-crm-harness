import { defineLogicFunction } from 'twenty-sdk/define';
import { changeCaseStatus, type ChangeStatusRequest } from './case-status';

// The Change status button's server side (Phase 1b spec 5.5): POST /s/change-case-status, signed in.
export default defineLogicFunction({
  universalIdentifier: '8f77fbaa-473a-4924-a63f-3ada65b6cefc',
  name: 'change-case-status',
  description: 'Changes a Case status by the allowed moves: pauses its clock, closes or reopens it (Phase 1b spec 5.5)',
  timeoutSeconds: 30,
  handler: async (event: { body: ChangeStatusRequest | null }) => ({ __twentyHttpResponse: true, ...(await changeCaseStatus(event.body)) }),
  httpRouteTriggerSettings: { path: '/change-case-status', httpMethod: 'POST', isAuthRequired: true },
} as any);
