import { defineLogicFunction } from 'twenty-sdk/define';
import { salesReport } from './sales-report';

// The Sales report's figures: POST /s/sales-report with the filters, for a Manager or Admin.
export default defineLogicFunction({
  universalIdentifier: 'e254a1f5-5626-4dfb-bc0c-30086eb4ba59',
  name: 'sales-report',
  description: 'Counts the Sales report for a Manager or Admin (Phase 1b spec 5.8)',
  timeoutSeconds: 60,
  handler: async (event: { body: Record<string, unknown> | null }) => ({ __twentyHttpResponse: true, ...(await salesReport.figures(event.body)) }),
  httpRouteTriggerSettings: { path: '/sales-report', httpMethod: 'POST', isAuthRequired: true },
} as any);
