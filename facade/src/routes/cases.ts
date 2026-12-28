// POST /v1/cases (spec 5.4): another system raises a customer matter on a known Person. It lands
// in the service queue Open and unassigned, once per Idempotency-Key.
import type { FastifyInstance } from 'fastify';
import { createCase } from '../cases/create-case.js';
import { CaseRequest } from '../domain/case.js';
import type { TwentyClient } from '../twenty/client.js';
import { parseBody, requireIdempotencyKey } from './validation.js';

export function caseRoutes(app: FastifyInstance, twenty: TwentyClient) {
  app.post('/v1/cases', async (request, reply) => {
    const idempotencyKey = requireIdempotencyKey(request);
    const body = parseBody(CaseRequest, request.body);

    const result = await createCase(twenty, body, idempotencyKey);

    return reply.status(result.status).send(result.body);
  });
}
