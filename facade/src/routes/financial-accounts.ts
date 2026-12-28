// The ETL loads Financial Accounts (spec 5.4): one by PUT, or up to 500 by batch.
import type { FastifyInstance } from 'fastify';
import { upsertFinancialAccount } from '../financial-accounts/upsert-financial-account.js';
import { AccountNo, FinancialAccountBatch, FinancialAccountRequest } from '../domain/financial-account.js';
import { loadFinancialAccountBatch } from '../financial-accounts/load-batch.js';
import { ApiError } from '../errors.js';
import type { TwentyClient } from '../twenty/client.js';
import { parseBody } from './validation.js';

export function financialAccountRoutes(app: FastifyInstance, twenty: TwentyClient) {
  app.put<{ Params: { accountNo: string } }>('/v1/financial-accounts/:accountNo', async (request, reply) => {
    const accountNo = AccountNo.safeParse(request.params.accountNo);
    if (!accountNo.success) throw new ApiError('VALIDATION_FAILED', 'accountNo is not valid', 'accountNo');
    const account = parseBody(FinancialAccountRequest, request.body);

    const result = await upsertFinancialAccount(twenty, accountNo.data, account);

    return reply.status(result.status).send(result.body);
  });

  // "::" is Fastify's escape for a literal colon: the path is /v1/financial-accounts:batch.
  app.post('/v1/financial-accounts::batch', async (request) => {
    const batch = parseBody(FinancialAccountBatch, request.body);

    return loadFinancialAccountBatch(twenty, batch);
  });
}
