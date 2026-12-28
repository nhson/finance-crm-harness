// What the ETL sends for one Financial FinancialAccount (spec 4.3, 5.4 PUT /v1/financial-accounts).
import { z } from 'zod';
import { IsoDate, SourceKey } from './schemas.js';
import { PRODUCT_TYPES } from './opportunity.js';

export const FINANCIAL_ACCOUNT_STATUSES = ['ACTIVE', 'CLOSED', 'WRITTEN_OFF'] as const;

/** Whole Vietnamese dong. Capped well inside what Twenty's micros can hold exactly. */
const Vnd = z.int().min(0).max(1e15);

export const FinancialAccountRequest = z.strictObject({
  holderExternalId: SourceKey,
  productType: z.enum(PRODUCT_TYPES).optional(),
  productName: z.string().trim().min(1).max(200).optional(),
  status: z.enum(FINANCIAL_ACCOUNT_STATUSES).optional(),
  limitOrPrincipal: Vnd.optional(),
  outstandingBalance: Vnd.optional(),
  nextDueDate: IsoDate.optional(),
  daysPastDue: z.int().min(0).optional(),
  lastPaymentDate: IsoDate.optional(),
  lastPaymentAmount: Vnd.optional(),
  openedDate: IsoDate.optional(),
});

export type FinancialAccount = z.output<typeof FinancialAccountRequest>;

/** The account number in the URL: the upsert key. */
export const AccountNo = SourceKey;

/** Most records one batch call may carry (SA-02); tuned to the F0-30 measurement. */
export const MAX_BATCH_RECORDS = 500;

/** One record of a batch: the single PUT's body plus its account number. */
export const FinancialAccountBatchRecord = FinancialAccountRequest.extend({ accountNo: AccountNo });

/** The envelope. Records are checked one by one, so one bad record never stops the others. */
export const FinancialAccountBatch = z.strictObject({
  batchId: z.string().trim().min(1).max(100),
  records: z.array(z.unknown()).max(MAX_BATCH_RECORDS),
});

export type FinancialAccountBatchEnvelope = z.output<typeof FinancialAccountBatch>;
