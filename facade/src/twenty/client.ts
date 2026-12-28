// The only code that talks to Twenty, through task-shaped operations (create a Person, create an
// Opportunity, ...) so routes never see Twenty's record shapes.
import type { CardRequestReason, CaseType } from '../domain/case.js';
import { type LeadSource, OPEN_STAGES, type ProductType } from '../domain/opportunity.js';
import type { FinancialAccountFields, StoredFinancialAccountFields } from '../domain/financial-account-sync.js';
import type { PersonFields } from '../domain/customer-sync.js';
import type { PersonMatch } from '../domain/matching.js';
import { ApiError } from '../errors.js';

export type TwentyConfig = { url: string; apiKey: string | undefined; timeoutMs?: number };

/** Person fields the facade writes. Undefined leaves a field as it is. */
export type PersonUpdate = Partial<PersonFields> & {
  /** Customer ID in the source system (CIF). Set only from the ETL. */
  externalId?: string | undefined;
  /** Flags the Person for review with this note (ADR 0005). */
  reviewNote?: string | undefined;
};

export type NewPerson = PersonFields & {
  externalId?: string | undefined;
  /** Set for a Person an ambiguous match created (ADR 0005). */
  reviewNote?: string | undefined;
};

/** A Person as matching and the ETL see it. Empty values come back as null. */
export type PersonSummary = {
  id: string;
  externalId: string | null;
  fullName: string | null;
  /** E.164, +84… */
  phone: string | null;
  nationalId: string | null;
  email: string | null;
  dateOfBirth: string | null;
  province: string | null;
  needsReview: boolean;
  reviewNote: string | null;
};

type TwentyPerson = {
  id: string;
  externalId: string | null;
  name: { firstName: string | null; lastName: string | null } | null;
  phones: { primaryPhoneNumber: string | null; primaryPhoneCallingCode: string | null } | null;
  emails: { primaryEmail: string | null } | null;
  nationalId: string | null;
  dateOfBirth: string | null;
  province: string | null;
  needsReview: boolean | null;
  reviewNote: string | null;
};

const PERSON_GRAPHQL_FIELDS =
  'id externalId name { firstName lastName } phones { primaryPhoneNumber primaryPhoneCallingCode } emails { primaryEmail } nationalId dateOfBirth province needsReview reviewNote';

// Twenty keeps a phone as calling code plus national number: +84912345678 is "+84" and "912345678".
const VN_PHONE = /^\+84(\d{9,10})$/;
function phoneParts(phone: string) {
  const national = VN_PHONE.exec(phone)?.[1];
  if (!national) throw new Error('Not a normalised Vietnamese phone');
  return { primaryPhoneNumber: national, primaryPhoneCountryCode: 'VN', primaryPhoneCallingCode: '+84' };
}

const toPersonSummary = (p: TwentyPerson): PersonSummary => ({
  id: p.id,
  externalId: p.externalId || null,
  fullName: [p.name?.firstName, p.name?.lastName].filter(Boolean).join(' ') || null,
  phone: p.phones?.primaryPhoneNumber ? `${p.phones.primaryPhoneCallingCode ?? '+84'}${p.phones.primaryPhoneNumber}` : null,
  nationalId: p.nationalId || null,
  email: p.emails?.primaryEmail || null,
  dateOfBirth: p.dateOfBirth || null,
  province: p.province || null,
  needsReview: p.needsReview === true,
  reviewNote: p.reviewNote || null,
});

// One mapping from our Person fields to Twenty's record shape, for creates and updates.
function personRecord(fields: PersonUpdate): Record<string, unknown> {
  return {
    // Vietnamese names are written family name first; the whole name goes in firstName so
    // Twenty shows it in that order.
    ...(fields.fullName !== undefined ? { name: { firstName: fields.fullName, lastName: '' } } : {}),
    ...(fields.phone !== undefined ? { phones: phoneParts(fields.phone) } : {}),
    ...(fields.email !== undefined ? { emails: { primaryEmail: fields.email } } : {}),
    ...(fields.nationalId !== undefined ? { nationalId: fields.nationalId } : {}),
    ...(fields.dateOfBirth !== undefined ? { dateOfBirth: fields.dateOfBirth } : {}),
    ...(fields.province !== undefined ? { province: fields.province } : {}),
    ...(fields.externalId !== undefined ? { externalId: fields.externalId } : {}),
    ...(fields.reviewNote !== undefined ? { needsReview: true, reviewNote: fields.reviewNote } : {}),
  };
}

// Twenty keeps money as micros with a currency code (a numeric column). Whole VND goes in as a
// string, exact at any size.
type Money = { amountMicros: number | string | null } | null;
const vndMoney = (amount: number) => ({ amountMicros: `${amount}000000`, currencyCode: 'VND' });
// Exact at any size: integer arithmetic on the digits, never a float division.
const vndFromMoney = (money: Money) =>
  money?.amountMicros === null || money?.amountMicros === undefined
    ? null
    : Number((BigInt(typeof money.amountMicros === 'string' ? money.amountMicros : Math.round(money.amountMicros)) + 500_000n) / 1_000_000n);

/** A Financial Account as the ETL compares it. */
export type StoredFinancialAccount = StoredFinancialAccountFields & { id: string };

type TwentyFinancialAccount = {
  id: string;
  holderId: string | null;
  productType: string | null;
  productName: string | null;
  status: string | null;
  limitOrPrincipal: Money;
  outstandingBalance: Money;
  nextDueDate: string | null;
  daysPastDue: number | null;
  lastPaymentDate: string | null;
  lastPaymentAmount: Money;
  openedDate: string | null;
};
const MONEY = '{ amountMicros }';
const FINANCIAL_ACCOUNT_GRAPHQL_FIELDS = `id holderId productType productName status limitOrPrincipal ${MONEY} outstandingBalance ${MONEY} nextDueDate daysPastDue lastPaymentDate lastPaymentAmount ${MONEY} openedDate`;

const toStoredFinancialAccount = (a: TwentyFinancialAccount): StoredFinancialAccount => ({
  id: a.id,
  holderId: a.holderId,
  productType: a.productType,
  productName: a.productName || null,
  status: a.status,
  limitOrPrincipal: vndFromMoney(a.limitOrPrincipal),
  outstandingBalance: vndFromMoney(a.outstandingBalance),
  nextDueDate: a.nextDueDate,
  daysPastDue: a.daysPastDue,
  lastPaymentDate: a.lastPaymentDate,
  lastPaymentAmount: vndFromMoney(a.lastPaymentAmount),
  openedDate: a.openedDate,
});

const MONEY_FIELDS = new Set<keyof FinancialAccountFields>(['limitOrPrincipal', 'outstandingBalance', 'lastPaymentAmount']);

// Our account values in Twenty's record shape, with the sync time that every write carries (CM-08).
function financialAccountRecord(fields: Partial<FinancialAccountFields>, syncedAt: Date): Record<string, unknown> {
  const record: Record<string, unknown> = { lastSyncedAt: syncedAt.toISOString() };
  for (const [field, value] of Object.entries(fields) as [keyof FinancialAccountFields, FinancialAccountFields[keyof FinancialAccountFields]][]) {
    if (value !== undefined) record[field] = MONEY_FIELDS.has(field) ? vndMoney(value as number) : value;
  }
  return record;
}

// Enough to tell "one" from "several"; matching needs no more.
const MATCH_LIMIT = 10;

export type NewOpportunity = {
  name: string;
  productType: ProductType;
  source: LeadSource;
  /** The Idempotency-Key: unique, so only one request can create this Opportunity. */
  requestId: string;
  requestHash: string;
  productName?: string | undefined;
  /** Whole VND */
  amount?: number | undefined;
  note?: string | undefined;
  /** Workspace members, sent only by the CRM's own App code (ADR 0016). */
  ownerId?: string | undefined;
  referredById?: string | undefined;
  referralReason?: string | undefined;
  /** An imported Lead, waiting in the Import pool from its creation (ADR 0017). */
  inImportPool?: true | undefined;
};

/** An Opportunity created by a request, as needed to replay that request's answer. */
export type RequestedOpportunity = {
  id: string;
  requestHash: string | null;
  /** Null until the request that created it has linked the Person. */
  personId: string | null;
  match: PersonMatch | null;
  createdAt: Date;
};

const PERSON_MATCHES: Record<string, PersonMatch> = { NEW: 'new', EXISTING: 'existing', AMBIGUOUS: 'ambiguous' };

export type NewCase = {
  subject: string;
  caseType: CaseType;
  cardRequestReason?: CardRequestReason;
  description: string | undefined;
  personId: string;
  financialAccountId: string | undefined;
  requestId: string;
  requestHash: string;
};

/** The Case a request with an Idempotency-Key created. */
export type RequestedCase = { id: string; requestHash: string | null };

/**
 * A unique field (nationalId, externalId, requestId, ...) already holds this value. Twenty has no
 * error code for it: a 400 whose message says "duplicate entry" (spike S4). Recognised only here,
 * and an e2e test fails loudly if a Twenty upgrade changes the text.
 */
export class TwentyDuplicate extends Error {
  constructor(readonly operation: string) {
    super(`Twenty refused ${operation}: a unique value is already taken`);
    this.name = 'TwentyDuplicate';
  }
}

/** Twenty refused the request (4xx). Not shown to callers: it becomes INTERNAL_ERROR. */
export class TwentyRejected extends Error {
  constructor(
    readonly status: number,
    readonly operation: string,
  ) {
    super(`Twenty refused ${operation} with HTTP ${status}`);
    this.name = 'TwentyRejected';
  }
}

function unknownMatch(value: string): never {
  throw new Error(`Unknown personMatch option ${value}`);
}

export function createTwentyClient({ url, apiKey, timeoutMs = 5_000 }: TwentyConfig) {
  async function request(operation: string, method: string, path: string, body?: unknown) {
    if (!apiKey) {
      throw new ApiError('UPSTREAM_UNAVAILABLE', 'The facade has no Twenty API key yet (run `make apply`)');
    }
    let res: Response;
    try {
      res = await fetch(`${url}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${apiKey}`,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new ApiError('UPSTREAM_UNAVAILABLE', 'Twenty cannot be reached');
    }
    // 429: Twenty's rate limit (compose sets it high); the caller should retry later.
    if (res.status >= 500 || res.status === 401 || res.status === 403 || res.status === 429) {
      throw new ApiError('UPSTREAM_UNAVAILABLE', `Twenty answered HTTP ${res.status}`);
    }
    if (!res.ok) {
      const text = await res.text();
      if (res.status === 400 && /duplicate entry/i.test(text)) throw new TwentyDuplicate(operation);
      throw new TwentyRejected(res.status, operation);
    }
    return res;
  }

  // Creates one record through REST and returns its id. Twenty answers
  // { data: { <operation>: { id, ... } } }, e.g. { data: { createPerson: { id } } }.
  async function create(operation: string, restPath: string, record: unknown): Promise<string> {
    const res = await request(operation, 'POST', `/rest/${restPath}`, record);
    const { data } = (await res.json()) as { data: Record<string, { id: string }> };
    const created = data[operation];
    if (!created) throw new Error(`Twenty's answer to ${operation} has no ${operation} record`);
    return created.id;
  }

  // A read through GraphQL, used where a filter value is caller-chosen text: variables keep it out
  // of the query. GraphQL reports failures (throttling among them) in `errors` with HTTP 200; the
  // call only reads, so the caller can safely retry.
  async function graphql<T>(operation: string, query: string, variables: Record<string, unknown>): Promise<T> {
    const res = await request(operation, 'POST', '/graphql', { query, variables });
    const body = (await res.json()) as { data?: T; errors?: unknown[] };
    if (!body.data || body.errors?.length) throw new ApiError('UPSTREAM_UNAVAILABLE', `Twenty could not answer ${operation}`);
    return body.data;
  }

  async function findPeople(operation: string, filter: string): Promise<PersonSummary[]> {
    const query = new URLSearchParams({ filter, limit: String(MATCH_LIMIT) });
    const res = await request(operation, 'GET', `/rest/people?${query}`);
    const { data } = (await res.json()) as { data: { people: TwentyPerson[] } };
    return data.people.map(toPersonSummary);
  }

  return {
    /** People whose primary phone is this E.164 number (+84…). Additional phones are not matched. */
    async findPeopleByPhone(phone: string): Promise<PersonSummary[]> {
      // phoneParts only lets digits through, so the value is safe inside the filter string.
      const { primaryPhoneNumber, primaryPhoneCallingCode } = phoneParts(phone);
      return findPeople(
        'findPeopleByPhone',
        `and(phones.primaryPhoneNumber[eq]:"${primaryPhoneNumber}",phones.primaryPhoneCallingCode[eq]:"${primaryPhoneCallingCode}")`,
      );
    },

    /** People with this national ID: at most one, since the field is unique. */
    async findPeopleByNationalId(nationalId: string): Promise<PersonSummary[]> {
      if (!/^\d{12}$/.test(nationalId)) throw new Error('Not a 12-digit national ID');
      return findPeople('findPeopleByNationalId', `nationalId[eq]:"${nationalId}"`);
    },

    /** The Person with this customer ID (CIF), if any. */
    async findPersonByExternalId(externalId: string): Promise<PersonSummary | undefined> {
      // GraphQL with a variable: the customer ID comes from the URL, unsafe inside a REST filter.
      const people = await graphql<{ people: { edges: { node: TwentyPerson }[] } }>(
        'findPersonByExternalId',
        `query($externalId: String) { people(filter: { externalId: { eq: $externalId } }) { edges { node { ${PERSON_GRAPHQL_FIELDS} } } } }`,
        { externalId },
      );
      const node = people.people.edges[0]?.node;
      return node ? toPersonSummary(node) : undefined;
    },

    /** The Financial Account with this account number, if any. */
    async findFinancialAccountByNo(accountNo: string): Promise<StoredFinancialAccount | undefined> {
      const data = await graphql<{ financialAccounts: { edges: { node: TwentyFinancialAccount }[] } }>(
        'findAccountByNo',
        `query($accountNo: String) { financialAccounts(filter: { accountNo: { eq: $accountNo } }) { edges { node { ${FINANCIAL_ACCOUNT_GRAPHQL_FIELDS} } } } }`,
        { accountNo },
      );
      const node = data.financialAccounts.edges[0]?.node;
      return node ? toStoredFinancialAccount(node) : undefined;
    },

    async createFinancialAccount(accountNo: string, fields: Partial<FinancialAccountFields>, syncedAt: Date): Promise<string> {
      return create('createFinancialAccount', 'financialAccounts', { accountNo, ...financialAccountRecord(fields, syncedAt) });
    },

    /** Writes the changed values and the sync time. */
    async updateFinancialAccount(id: string, changes: Partial<FinancialAccountFields>, syncedAt: Date): Promise<void> {
      await request('updateAccount', 'PATCH', `/rest/financialAccounts/${id}`, financialAccountRecord(changes, syncedAt));
    },

    /** Writes only the given fields; does nothing when there are none. */
    async updatePerson(id: string, patch: PersonUpdate): Promise<void> {
      const record = personRecord(patch);
      if (Object.keys(record).length === 0) return;
      await request('updatePerson', 'PATCH', `/rest/people/${id}`, record);
    },

    /** Resolves when Twenty answers an authenticated request with the facade's key. */
    async ping(): Promise<void> {
      await request('ping', 'GET', '/rest/people?limit=1');
    },

    async createPerson(person: NewPerson): Promise<string> {
      return create('createPerson', 'people', personRecord(person));
    },

    /** Creates the Opportunity without its Person; `linkPerson` adds it. */
    async createOpportunity(opportunity: NewOpportunity): Promise<string> {
      return create('createOpportunity', 'opportunities', {
        name: opportunity.name,
        stage: 'NEW',
        productType: opportunity.productType,
        source: opportunity.source,
        requestId: opportunity.requestId,
        requestHash: opportunity.requestHash,
        ...(opportunity.productName ? { productName: opportunity.productName } : {}),
        // Micros as a string: amounts above ~9 billion VND would lose precision as a number.
        ...(opportunity.amount !== undefined
          ? { amount: vndMoney(opportunity.amount) }
          : {}),
        ...(opportunity.note ? { note: opportunity.note } : {}),
        ...(opportunity.ownerId ? { ownerId: opportunity.ownerId } : {}),
        ...(opportunity.referredById ? { referredById: opportunity.referredById } : {}),
        ...(opportunity.referralReason ? { referralReason: opportunity.referralReason } : {}),
        // Marked in the same write, so routing never sees an imported Lead that is not in the pool.
        ...(opportunity.inImportPool ? { inImportPool: true } : {}),
      });
    },

    async linkPerson(opportunityId: string, personId: string, match: PersonMatch): Promise<void> {
      await request('linkPerson', 'PATCH', `/rest/opportunities/${opportunityId}`, {
        pointOfContactId: personId,
        personMatch: match.toUpperCase(),
      });
    },

    /** The Person's newest Lead or deal for this product that is still being worked, if any. */
    async findOpenOpportunity(personId: string, productType: ProductType): Promise<{ id: string; ownerId: string | null } | undefined> {
      const data = await graphql<{ opportunities: { edges: { node: { id: string; ownerId: string | null } }[] } }>(
        'findOpenOpportunity',
        `query($personId: UUID) { opportunities(filter: { and: [{ pointOfContactId: { eq: $personId } }, { productType: { eq: ${productType} } }, { stage: { in: [${OPEN_STAGES.join(', ')}] } }] }, first: 1, orderBy: [{ createdAt: DescNullsLast }]) { edges { node { id ownerId } } } }`,
        { personId },
      );
      return data.opportunities.edges[0]?.node;
    },

    async personExists(id: string): Promise<boolean> {
      const data = await graphql<{ people: { edges: unknown[] } }>(
        'personExists',
        'query($id: UUID) { people(filter: { id: { eq: $id } }) { edges { node { id } } } }',
        { id },
      );
      return data.people.edges.length > 0;
    },

    /** Creates the Case already linked: status Open, no owner, openedAt now (the object's defaults). */
    async createCase(newCase: NewCase): Promise<string> {
      return create('createCase', 'cases', {
        subject: newCase.subject,
        caseType: newCase.caseType,
        personId: newCase.personId,
        requestId: newCase.requestId,
        requestHash: newCase.requestHash,
        ...(newCase.description ? { description: { markdown: newCase.description } } : {}),
        ...(newCase.cardRequestReason ? { cardRequestReason: newCase.cardRequestReason } : {}),
        ...(newCase.financialAccountId ? { financialAccountId: newCase.financialAccountId } : {}),
      });
    },

    /** The Case a request with this Idempotency-Key created, if any. */
    async findCaseByRequestId(requestId: string): Promise<RequestedCase | undefined> {
      // GraphQL with a variable: the key is caller-chosen text, unsafe inside a REST filter string.
      const data = await graphql<{ cases: { edges: { node: { id: string; requestHash: string | null } }[] } }>(
        'findCaseByRequestId',
        'query($requestId: String) { cases(filter: { requestId: { eq: $requestId } }) { edges { node { id requestHash } } } }',
        { requestId },
      );
      const node = data.cases.edges[0]?.node;
      return node ? { id: node.id, requestHash: node.requestHash || null } : undefined;
    },

    /** The Opportunity a request with this Idempotency-Key created, if any. */
    async findOpportunityByRequestId(requestId: string): Promise<RequestedOpportunity | undefined> {
      // GraphQL with a variable: the key is caller-chosen text, unsafe inside a REST filter string.
      const data = await graphql<{
        opportunities: {
          edges: { node: { id: string; requestHash: string | null; pointOfContactId: string | null; personMatch: string | null; createdAt: string } }[];
        };
      }>(
        'findOpportunityByRequestId',
        'query($requestId: String) { opportunities(filter: { requestId: { eq: $requestId } }) { edges { node { id requestHash pointOfContactId personMatch createdAt } } } }',
        { requestId },
      );
      const node = data.opportunities.edges[0]?.node;
      if (!node) return undefined;
      return {
        id: node.id,
        requestHash: node.requestHash || null,
        personId: node.pointOfContactId,
        match: node.personMatch ? (PERSON_MATCHES[node.personMatch] ?? unknownMatch(node.personMatch)) : null,
        createdAt: new Date(node.createdAt),
      };
    },
  };
}

export type TwentyClient = ReturnType<typeof createTwentyClient>;
