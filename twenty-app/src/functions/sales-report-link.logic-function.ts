import { defineLogicFunction } from 'twenty-sdk/define';
import { salesReport } from './sales-report';

// A short-lived link to one table as CSV: POST /s/sales-report-link, for a Manager or Admin.
export default defineLogicFunction({
  universalIdentifier: '99d5c63d-5240-45bb-a30d-c03e44c3d968',
  name: 'sales-report-link',
  description: 'Signs a link to a table of the Sales report as CSV (Phase 1b spec 5.8)',
  timeoutSeconds: 60,
  handler: async (event: { body: Record<string, unknown> | null }) => ({ __twentyHttpResponse: true, ...(await salesReport.link(event.body)) }),
  httpRouteTriggerSettings: { path: '/sales-report-link', httpMethod: 'POST', isAuthRequired: true },
} as any);
