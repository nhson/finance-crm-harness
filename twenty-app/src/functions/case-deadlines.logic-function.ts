import { defineLogicFunction } from 'twenty-sdk/define';
import { routeMissedCases } from './catch-up';
import { scanCaseDeadlines } from './case-deadlines';

// Every 5 minutes (spec 5): warn Case owners near their deadline, and escalate overdue Cases,
// then route new Cases whose own routing run was lost (5.7).
export default defineLogicFunction({
  universalIdentifier: '08bc3c2b-412a-4ec5-9633-966b42fb5eb9',
  name: 'case-deadlines',
  description: 'Warns Case owners near the deadline and escalates overdue Cases to the Team lead, and routes new Cases that routing missed (spec 5.7)',
  timeoutSeconds: 240,
  handler: async () => ({ ...(await scanCaseDeadlines()), ...(await routeMissedCases()) }),
  cronTriggerSettings: { pattern: '*/5 * * * *' },
  onJobFailure: (failure: { error: { message: string } }) => console.error(`case-deadlines failed: ${failure.error.message}`),
} as any);
