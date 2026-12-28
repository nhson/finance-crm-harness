import { defineLogicFunction } from 'twenty-sdk/define';
import { rejectsFile } from './lead-import';

// The rejected rows as a CSV file: GET /s/lead-import-rejects. Open, because a link cannot carry the sign-in; the signature in the link is checked instead (spike S20).
export default defineLogicFunction({
  universalIdentifier: '9ead4f12-fd2e-40a5-a69e-ace42ba5fbcc',
  name: 'lead-import-rejects',
  description: 'Downloads the rejected rows of a Lead import by a signed link (Phase 1b spec 5.3)',
  timeoutSeconds: 30,
  handler: async (event: { queryStringParameters?: Record<string, string> }) => ({ __twentyHttpResponse: true, ...(await rejectsFile(event.queryStringParameters ?? {})) }),
  httpRouteTriggerSettings: { path: '/lead-import-rejects', httpMethod: 'GET', isAuthRequired: false },
} as any);
