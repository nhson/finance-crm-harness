import { defineLogicFunction } from 'twenty-sdk/define';
import { scanFunded } from './funded';

// Every 5 minutes (Phase 1b spec 5.7, ADR 0020): deals whose loan or card has arrived in the Daily Extract.
export default defineLogicFunction({
  universalIdentifier: '668ec2ea-d7ff-4192-8fc3-c595c3909473',
  name: 'funded-scan',
  description: 'Moves a deal to Funded when its new Financial Account arrives, or asks a manager to choose (Phase 1b spec 5.7)',
  timeoutSeconds: 240,
  handler: () => scanFunded(),
  cronTriggerSettings: { pattern: '*/5 * * * *' },
  onJobFailure: (failure: { error: { message: string } }) => console.error(`funded-scan failed: ${failure.error.message}`),
} as any);
