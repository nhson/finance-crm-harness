// POST /v1/leads (spec 5.4): a Lead from a web form or another source becomes a Person (matched or
// created, 5.3) and an Opportunity in New with no owner, once per Idempotency-Key. The CRM's own
// App code (caller `crm`) may say more, and is told of an open deal instead (Phase 1b spec 6).
import type { FastifyInstance } from 'fastify';
import { CrmLeadRequest, LeadRequest } from '../domain/lead.js';
import { createCrmLead, createLead } from '../leads/create-lead.js';
import type { TwentyClient } from '../twenty/client.js';
import { parseBody, requireIdempotencyKey } from './validation.js';

export function leadRoutes(app: FastifyInstance, twenty: TwentyClient) {
  app.post('/v1/leads', async (request, reply) => {
    const idempotencyKey = requireIdempotencyKey(request);

    const result =
      request.caller === 'crm'
        ? await createCrmLead(twenty, parseBody(CrmLeadRequest, request.body), idempotencyKey)
        : await createLead(twenty, parseBody(LeadRequest, request.body), idempotencyKey);

    return reply.status(result.status).send(result.body);
  });
}
