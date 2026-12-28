import { defineLogicFunction } from 'twenty-sdk/define';
import { serviceReport } from './service-report';

// A table of the Service report as CSV: GET /s/service-report-file. Open, because a link cannot carry the
// sign-in; the signature in the link is checked instead (spike S20).
export default defineLogicFunction({
  universalIdentifier: '20c09c75-b4b2-4a9e-b340-b76949ab8cea',
  name: 'service-report-file',
  description: 'Downloads a table of the Service report by a signed link (Phase 1b spec 5.8)',
  timeoutSeconds: 60,
  handler: async (event: { queryStringParameters?: Record<string, string> }) => ({ __twentyHttpResponse: true, ...(await serviceReport.file(event.queryStringParameters ?? {})) }),
  httpRouteTriggerSettings: { path: '/service-report-file', httpMethod: 'GET', isAuthRequired: false },
} as any);
