import { defineLogicFunction } from 'twenty-sdk/define';
import { rejectsLink } from './lead-import';

// A short-lived link to an import's rejected rows: POST /s/lead-import-link, for a Manager or Admin.
export default defineLogicFunction({
  universalIdentifier: '7b141676-c362-4c8b-ae54-2810c17a494c',
  name: 'lead-import-link',
  description: 'Signs a link to the rejected rows of a Lead import (Phase 1b spec 5.3)',
  timeoutSeconds: 30,
  handler: async (event: { body: { importId?: string } | null }) => ({ __twentyHttpResponse: true, ...(await rejectsLink(event.body)) }),
  httpRouteTriggerSettings: { path: '/lead-import-link', httpMethod: 'POST', isAuthRequired: true },
} as any);
