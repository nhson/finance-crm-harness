import { defineLogicFunction } from 'twenty-sdk/define';
import { routeMissedLeads } from './catch-up';
import { handOutImportPool } from './import-pool';
import { scanMissedFirstContacts } from './missed-first-contact';

// Every 5 minutes (spec 5): reassign or escalate Leads past their first-contact deadline (5.2),
// then route new Leads whose own routing run was lost (5.1), then hand out the Import pool with the
// room that is left (Phase 1b spec 5.3).
export default defineLogicFunction({
  universalIdentifier: '036874ac-e58b-48a0-ac6d-5e644a43ba32',
  name: 'missed-first-contact',
  description: 'Reassigns or escalates Leads past their first-contact deadline, routes new Leads that routing missed, and hands out the Import pool (spec 5.1, 5.2; Phase 1b spec 5.3)',
  timeoutSeconds: 240,
  handler: async () => ({ ...(await scanMissedFirstContacts()), ...(await routeMissedLeads()), ...(await handOutImportPool()) }),
  cronTriggerSettings: { pattern: '*/5 * * * *' },
  onJobFailure: (failure: { error: { message: string } }) => console.error(`missed-first-contact failed: ${failure.error.message}`),
} as any);
