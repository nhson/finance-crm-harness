import { defineLogicFunction } from 'twenty-sdk/define';
import { startImport, type ImportRequest } from './lead-import';

// Saves a file's rows as a Lead import: POST /s/start-lead-import, for a Manager or Admin.
export default defineLogicFunction({
  universalIdentifier: 'dcafc3b8-3d53-422b-9aac-cff4e3a20411',
  name: 'start-lead-import',
  description: 'Saves the rows of a Lead import for the scheduled run (Phase 1b spec 5.3)',
  timeoutSeconds: 120,
  handler: async (event: { body: ImportRequest | null }) => ({ __twentyHttpResponse: true, ...(await startImport(event.body)) }),
  httpRouteTriggerSettings: { path: '/start-lead-import', httpMethod: 'POST', isAuthRequired: true },
} as any);
