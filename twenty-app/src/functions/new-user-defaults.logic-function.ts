import { defineLogicFunction, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { gql } from './crm';

// What every new user starts with: the light theme (spec 6, ADR 0014), and Vietnamese with Vietnamese
// date, time and number formats (CM-07, ADR 0015). Twenty has no setting for these defaults, so the
// App sets them once, when the user joins; they may still switch.
const DEFAULTS = { colorScheme: 'Light', locale: 'vi-VN', dateFormat: 'DAY_FIRST', timeFormat: 'HOUR_24', numberFormat: 'DOTS_AND_COMMA' };

export default defineLogicFunction({
  universalIdentifier: '1e505b33-1280-4e3c-b6c7-64163e3083a0',
  name: 'new-user-defaults',
  description: 'Gives a new user the light theme, Vietnamese and Vietnamese formats (spec 6, CM-07)',
  timeoutSeconds: 30,
  handler: async (event: { recordId: string }) => {
    await gql("mutation($id: UUID!, $data: WorkspaceMemberUpdateInput!) { updateWorkspaceMember(id: $id, data: $data) { id } }", { id: event.recordId, data: DEFAULTS });
    return { outcome: 'set' };
  },
  eventTriggerSettings: { on: 'recordEvent', objectUniversalIdentifier: STD.workspaceMember.universalIdentifier, action: 'created' },
  onJobFailure: (failure: { payload: unknown; error: { message: string } }) =>
    console.error(`new-user-defaults failed for ${JSON.stringify(failure.payload).slice(0, 200)}: ${failure.error.message}`),
} as any);
