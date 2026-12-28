import { defineLogicFunction } from 'twenty-sdk/define';
import { sendImports } from './lead-import';

// Every 5 minutes: sends the rows of waiting Lead imports to the facade, one at a time (Phase 1b spec
// 5.3). It stops itself after 4 minutes; what is left waits for the next run.
export default defineLogicFunction({
  universalIdentifier: '9545a920-12c7-4323-847b-6d3ac56906b3',
  name: 'send-lead-imports',
  description: 'Sends the rows of waiting Lead imports, one at a time, and carries on where the last run stopped (Phase 1b spec 5.3)',
  timeoutSeconds: 290,
  handler: sendImports,
  cronTriggerSettings: { pattern: '*/5 * * * *' },
  onJobFailure: (failure: { error: { message: string } }) => console.error(`send-lead-imports failed: ${failure.error.message}`),
} as any);
