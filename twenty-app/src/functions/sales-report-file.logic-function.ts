import { defineLogicFunction } from 'twenty-sdk/define';
import { salesReport } from './sales-report';

// A table of the Sales report as CSV: GET /s/sales-report-file. Open, because a link cannot carry the
// sign-in; the signature in the link is checked instead (spike S20).
export default defineLogicFunction({
  universalIdentifier: 'feac5d8a-e98c-4f1b-8e3c-43c3a887a441',
  name: 'sales-report-file',
  description: 'Downloads a table of the Sales report by a signed link (Phase 1b spec 5.8)',
  timeoutSeconds: 60,
  handler: async (event: { queryStringParameters?: Record<string, string> }) => ({ __twentyHttpResponse: true, ...(await salesReport.file(event.queryStringParameters ?? {})) }),
  httpRouteTriggerSettings: { path: '/sales-report-file', httpMethod: 'GET', isAuthRequired: false },
} as any);
