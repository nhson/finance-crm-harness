import { defineLogicFunction } from 'twenty-sdk/define';
import { serviceReport } from './service-report';

// The Service report's figures: POST /s/service-report with the filters, for a Manager or Admin.
export default defineLogicFunction({
  universalIdentifier: '1b75a6d3-80d3-4f61-b275-f4cc5b65c482',
  name: 'service-report',
  description: 'Counts the Service report for a Manager or Admin (Phase 1b spec 5.8)',
  timeoutSeconds: 60,
  handler: async (event: { body: Record<string, unknown> | null }) => ({ __twentyHttpResponse: true, ...(await serviceReport.figures(event.body)) }),
  httpRouteTriggerSettings: { path: '/service-report', httpMethod: 'POST', isAuthRequired: true },
} as any);
