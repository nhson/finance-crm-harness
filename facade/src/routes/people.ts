// PUT /v1/people/{externalId} (spec 5.4): the ETL upserts a customer by its source-system ID.
import type { FastifyInstance } from 'fastify';
import { CustomerRequest } from '../domain/customer.js';
import { SourceKey } from '../domain/schemas.js';
import { ApiError } from '../errors.js';
import { upsertCustomer } from '../people/upsert-customer.js';
import type { TwentyClient } from '../twenty/client.js';
import { parseBody } from './validation.js';

export function peopleRoutes(app: FastifyInstance, twenty: TwentyClient) {
  app.put<{ Params: { externalId: string } }>('/v1/people/:externalId', async (request, reply) => {
    const externalId = SourceKey.safeParse(request.params.externalId);
    if (!externalId.success) throw new ApiError('VALIDATION_FAILED', 'externalId is not valid', 'externalId');
    const customer = parseBody(CustomerRequest, request.body);

    const result = await upsertCustomer(twenty, externalId.data, customer);

    return reply.status(result.status).send(result.body);
  });
}
