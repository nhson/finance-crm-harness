import { defineLogicFunction } from 'twenty-sdk/define';
import { moveStage, type MoveStageRequest } from './move-stage';

export const MOVE_STAGE_PATH = '/move-stage';

// The Move stage button's server side (spec 5.4): POST /s/move-stage, signed in.
export default defineLogicFunction({
  universalIdentifier: '4a13200d-ee0f-49a2-b30b-dc2efe79c2ce',
  name: 'move-stage',
  description: 'Moves an Opportunity to a stage once it has what that stage needs (spec 5.4)',
  timeoutSeconds: 30,
  handler: async (event: { body: MoveStageRequest | null }) => {
    const answer = await moveStage(event.body as MoveStageRequest);
    return { __twentyHttpResponse: true, status: answer.status, body: answer.body };
  },
  httpRouteTriggerSettings: { path: MOVE_STAGE_PATH, httpMethod: 'POST', isAuthRequired: true },
} as any);
