import { defineLogicFunction } from 'twenty-sdk/define';
import { scanWorkOrders } from './work-orders';

// Every 5 minutes (Phase 1b spec 5.6): overdue Work orders, and what a lost run left behind.
export default defineLogicFunction({
  universalIdentifier: '40566ce0-70c4-453b-a247-177152df8b79',
  name: 'work-order-scan',
  description: 'Tells the Team lead about overdue Work orders, and repairs what a lost run left behind (Phase 1b spec 5.6)',
  timeoutSeconds: 240,
  handler: () => scanWorkOrders(),
  cronTriggerSettings: { pattern: '*/5 * * * *' },
  onJobFailure: (failure: { error: { message: string } }) => console.error(`work-order-scan failed: ${failure.error.message}`),
} as any);
