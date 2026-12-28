import { defineLogicFunction } from 'twenty-sdk/define';
import { listImports } from './lead-import';

// The Import leads page's list: GET /s/lead-imports. Says whether the caller may import at all.
export default defineLogicFunction({
  universalIdentifier: '9daf1212-d1b2-45c6-934d-825bc79d750b',
  name: 'lead-imports',
  description: 'The last Lead imports, for a Manager or Admin (Phase 1b spec 5.3)',
  timeoutSeconds: 30,
  handler: async () => ({ __twentyHttpResponse: true, ...(await listImports()) }),
  httpRouteTriggerSettings: { path: '/lead-imports', httpMethod: 'GET', isAuthRequired: true },
} as any);
