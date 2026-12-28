import { defineLogicFunction } from 'twenty-sdk/define';
import { serviceReport } from './service-report';

// A short-lived link to one table as CSV: POST /s/service-report-link, for a Manager or Admin.
export default defineLogicFunction({
  universalIdentifier: 'b27dd692-70c4-4456-a08c-841251b98b8b',
  name: 'service-report-link',
  description: 'Signs a link to a table of the Service report as CSV (Phase 1b spec 5.8)',
  timeoutSeconds: 60,
  handler: async (event: { body: Record<string, unknown> | null }) => ({ __twentyHttpResponse: true, ...(await serviceReport.link(event.body)) }),
  httpRouteTriggerSettings: { path: '/service-report-link', httpMethod: 'POST', isAuthRequired: true },
} as any);
