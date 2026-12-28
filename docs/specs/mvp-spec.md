# MVP specification: Twenty for sales and service, with an API

Dec 3, 2026 · Status: agreed in grilling session, ready for build

## 1. Purpose

Give the sales and service teams a working CRM to try on generated data, and give outside systems (web forms, the ETL) a stable API to feed it. The MVP proves the data model, the roles and the integration contract before the larger platform is built around them.

Terms follow [GLOSSARY.md](../../GLOSSARY.md). Decisions are in [docs/adr](../adr/).

## 2. Scope

**In**

- Twenty, self-hosted, configured by a Twenty App kept in this repo (ADR 0001).
- Four business objects: Person, Opportunity, Financial Account, Case.
- Five roles: Admin, Sales, Service, Manager, Integration.
- Saved views for daily work.
- The API facade: a separate TypeScript service (ADR 0002).
- A Daily Extract pipeline: Customers and Financial Accounts arrive once a day as CSV files and are loaded by Apache Airflow through the facade, with a run history, a missing-extract alert and a rejects report (ADR 0008, `docs/specs/etl-design.md`).
- A test-data generator: it writes a Daily Extract for the pipeline, and posts Leads and Cases to the facade.
- An automated end-to-end test.

**Out** (each with the requirement it postpones)

| Left out | Postpones |
| --- | --- |
| Any message, call or contact to a customer; compliance check; template register | CM-01, CM-02, SA-16, SA-53, SA-60 to 67, CS-50 to 67 |
| Chatwoot inbox, channels, n8n, Dograh, PITEL | CS-01 to 09, SA-31, phase 4 |
| SSO, gateway, TLS, masking, audit log | CM-05 (SSO part), CM-06, CM-09, F0-03, F0-04 |
| Automatic routing, open-lead limits, first-contact deadlines | SA-20 to 23 |
| Case deadlines, escalation, holds, back-office tasks | CS-32 to 36, CS-45 to 48 |
| Application, document checklist, Offer, Campaign, Consent | SA-44 to 45, SA-50 to 56, SA-66 |
| Automatic Funded on account arrival | SA-47 |
| Import history inside Twenty (the Airflow UI is the MVP's import screen) | SA-04, in part |
| Row-level visibility ("only my leads") | ADR 0006 |

## 3. Users and roles

Roles are declared in the Twenty App. Self-hosted Twenty enforces object and field permissions on the free edition.

| Role | Person | Opportunity | Financial Account | Case | Settings |
| --- | --- | --- | --- | --- | --- |
| Admin | all | all | all | all | yes |
| Manager | read, create, update | read, create, update | read | read, create, update | no |
| Sales | read, create, update | read, create, update | read | none | no |
| Service | read, create, update | read | read | read, create, update | no |
| Integration (facade API key only) | read, create, update | read, create, update | read, create, update | read, create, update | no |

- Admin is Twenty's built-in role. Manager, Sales and Service are declared in the Twenty App.
- Manager, Sales and Service can also use the records that support the work but are not in the table. They can read, create and update notes, tasks and attachments, and only read workspace members (to choose an owner), companies and a record's timeline. Every other object is closed to them, including objects added later.
- A new user gets Twenty's **Member** role, which `make apply` makes read-only, with no settings, until an admin gives them Manager, Sales or Service.
- `docs/role-check.md` lists the expected result of every cell, and `make e2e` checks each one with a signed-in test user per role (A5).
- No human role except Admin can edit any Financial Account field.
- No role other than Admin can delete records.
- Integration is assignable to API keys only, never to users.

## 4. Data model

Standard objects are extended. Custom objects are new. Select-list values marked *placeholder* are for the business owner to replace on screen.

### 4.1 Person (standard, extended)

| Field | Type | Notes |
| --- | --- | --- |
| name | standard | the full name, family name first, stored whole in first name so Twenty shows it in Vietnamese order |
| phones | standard | primary phone stored in +84 form |
| emails | standard | **not unique**: Twenty's default is unique, and `make apply` turns it off, because family members share addresses and email is not an identity (ADR 0005) |
| externalId | text, unique, optional | customer ID from the source system (CIF); set only by the ETL |
| nationalId | text, unique, optional | CCCD; stored plainly because all data is generated |
| dateOfBirth | date, optional | |
| province | select | the 34 provinces and cities after the 2025 merger |
| needsReview | boolean, default false | set when a match was ambiguous (ADR 0005) |
| reviewNote | text, optional | why it was flagged, e.g. "phone matches 2 people" |

The Company object is hidden from navigation. It is not used.

### 4.2 Opportunity (standard, extended)

| Field | Type | Notes |
| --- | --- | --- |
| name | standard | generated: "{Loan or Card} · {person name}" |
| pointOfContact | standard relation to Person | required in practice; the Person the Opportunity is for |
| owner | workspace member, optional | empty means unassigned |
| stage | standard select | New, Contacted, Qualified, Application, In assessment, Approved, Declined, Funded, Lost. Twenty's own Screening, Meeting, Proposal and Customer cannot be removed: they are inactive, after these |
| productType | select | Loan, Card |
| productName | text, optional | e.g. "Vay tiêu dùng tín chấp" |
| amount | standard currency | VND |
| source | select | Web form, Hotline, Referral, Partner, Walk-in (*placeholder*) |
| lostReason | select, optional | Not interested, Unreachable, Chose competitor, Not eligible, Other (*placeholder*) |
| requestId | text, unique, optional | the Idempotency-Key that created it; set only by the facade |
| requestHash | text, optional | hash of the normalised request body, for idempotency conflicts |
| personMatch | select, optional | New person, Existing person, Needs review: how the Lead's Person was found; set by the facade, and replayed with the original answer |
| note | text, optional | free text from the form |

A **Lead** is an Opportunity in New or Contacted (ADR 0003).

### 4.3 Financial Account (custom)

| Field | Type | Notes |
| --- | --- | --- |
| accountNo | text, unique, required | label field; the upsert key. Twenty cannot make a unique text field required, so the facade, the only writer, always sets it |
| holder | relation to Person, required | Twenty does not enforce a required relation; the facade, the only writer, always sets it. A Person with accounts cannot be deleted |
| productType | select | Loan, Card |
| productName | text | |
| status | select | Active, Closed, Written off |
| limitOrPrincipal | currency VND | card limit or loan principal |
| outstandingBalance | currency VND | |
| nextDueDate | date, optional | |
| daysPastDue | number, default 0 | |
| lastPaymentDate | date, optional | |
| lastPaymentAmount | currency VND, optional | |
| openedDate | date | |
| lastSyncedAt | date-time, required | set by the facade on every write (CM-08) |

### 4.4 Case (custom)

| Field | Type | Notes |
| --- | --- | --- |
| subject | text, required | label field |
| description | rich text, optional | |
| caseType | select, required | Enquiry, Request, Card request, Complaint, Dispute, Hardship. Labelled "Type"; `type` is a name Twenty reserves |
| status | select | Open (default), In progress, Waiting on customer, Closed |
| person | relation to Person, required | Twenty cannot make a relation required: the facade always sets it, but a Case made on screen can be saved without one (ADR 0004: an on-screen rule Twenty cannot enforce) |
| financialAccount | relation to Financial Account, optional | |
| owner | workspace member, optional | empty means unassigned |
| resolution | select, optional | Answered, Fixed, Referred to back office, No action needed (*placeholder*) |
| cause | select, optional | Customer question, Process error, System error, Staff behaviour, Other (*placeholder*) |
| openedAt | date-time | set on create |
| closedAt | date-time, optional | |
| requestId | text, unique, optional | the Idempotency-Key that created it |
| requestHash | text, optional | hash of the normalised request body |

### 4.5 Saved views

| View | Object | Filter or layout |
| --- | --- | --- |
| Unassigned leads | Opportunity | stage in (New, Contacted), owner empty |
| My leads | Opportunity | stage in (New, Contacted), owner = me |
| Loans board | Opportunity | kanban by stage, productType = Loan |
| Cards board | Opportunity | kanban by stage, productType = Card |
| Missing data | Opportunity | stage beyond Contacted, from Qualified to Funded, and (amount empty or productType empty); or stage = Lost and lostReason empty. A Lost Opportunity is only asked for its reason, since it can be lost before anyone asks for an amount |
| Unassigned cases | Case | status ≠ Closed, owner empty |
| My cases | Case | status ≠ Closed, owner = me |
| Cases missing close data | Case | status = Closed and (resolution or cause empty) |
| Cases without a Person | Case | person empty (Twenty cannot make the relation required, 4.4) |
| People to review | Person | needsReview = true |

The two "missing data" views stand in for on-screen validation, which Twenty cannot do (ADR 0004).

## 5. The API facade

### 5.1 General

- Base path `/v1`. JSON in and out. The contract is `facade/openapi.yaml`; the code is checked against it.
- **Auth.** `Authorization: Bearer <key>`. Each calling system has its own key, set in the environment as `name:key` pairs, e.g. `webform:…,etl:…,service:…` (web forms, the Daily Extract pipeline, and the service desk's systems that raise Cases). An unknown key returns 401. Each caller may call only its own routes, listed in one table in the facade (`facade/src/permissions.ts`): `webform` creates Leads, `etl` upserts People and Financial Accounts, `service` creates Cases. A known key on any other route gets 403 `FORBIDDEN` and nothing is written; a caller name with no entry may call nothing but `/health` (issue #25, Phase 1a). The caller's name goes into every log line.
- **Talking to Twenty.** One Twenty API key, bound to the Integration role.
- **Stateless.** The facade keeps no database. Idempotency and upserts rely on the unique fields in Twenty (`requestId`, `externalId`, `accountNo`), so concurrent duplicates are stopped by Twenty's unique constraint.
- **Errors.** Every error response has one shape:

  ```json
  { "error": { "code": "VALIDATION_FAILED", "message": "phone is not a valid Vietnamese number", "field": "phone" } }
  ```

  The codes are: `UNAUTHORIZED` (401), `FORBIDDEN` (403), `VALIDATION_FAILED` (422), `NOT_FOUND` (404), `IDEMPOTENCY_CONFLICT` (409), `PERSON_NOT_RESOLVED` (422), `UPSTREAM_UNAVAILABLE` (503), and `INTERNAL_ERROR` (500) for anything unexpected.
- **Logs.** One JSON line per request with a correlation ID (`X-Request-Id` if the caller sent one made only of letters, digits, `.`, `_` and `-`, at most 128 characters; otherwise generated, so a caller cannot forge log content). The ID is echoed in the response header. No national IDs or account numbers in logs (CM-06 starts here).
- **Health.** `GET /health` needs no key and returns 200 when Twenty answers an authenticated call with the facade's key, otherwise 503 `UPSTREAM_UNAVAILABLE`.
- **Where it runs.** Port 3100 locally (`FACADE_PORT`); the contract is `facade/openapi.yaml`.

### 5.2 Phone normalisation

Phones are parsed as Vietnamese numbers and stored in E.164: `0912 345 678` and `+84912345678` both become `+84912345678`. Anything that is not a valid Vietnamese mobile or landline number is rejected with `VALIDATION_FAILED` on `phone`.

### 5.3 Person matching (ADR 0005)

The facade uses this rule whenever it needs a Person and doesn't already have an `externalId` hit:

1. Find Persons whose phone equals the normalised phone.
2. If a `nationalId` was given, find Persons with that ID.
3. Combine the two sets of results:
   - Both empty: **new**. Create a Person.
   - Together they point to exactly one Person: **existing**, except when that Person was found by phone only and already holds a different `nationalId` from the request's (likely a relative sharing the phone): that is **ambiguous**. Use that Person. Fill in any of `nationalId`, `email` or `dateOfBirth` that are empty on the Person; never overwrite a value.
   - Anything else (several matches, or phone and ID point to different Persons): **ambiguous**. Create a new Person with `needsReview = true` and a `reviewNote` that names the conflict. If the given `nationalId` already belongs to another Person, the new Person is created without it, since `nationalId` is unique (ADR 0005).

### 5.4 Endpoints

#### `POST /v1/leads`

Creates a Lead from a web form or another source.

- **Header:** `Idempotency-Key` (required, 8 to 100 characters).
- **Body:** `fullName` (required), `phone` (required), `productType` (Loan or Card, required), `source` (one of the source values, required), `nationalId`, `email`, `productName`, `amount` (VND integer ≥ 0), `note`.
- **Behaviour:** Match or create the Person (5.3). Create an Opportunity with stage New, no owner, `requestId` set to the Idempotency-Key, and the given fields.
- **201:** `{ "personId", "opportunityId", "match": "new" | "existing" | "ambiguous" }`
- **Same key, same body:** returns 200 with the original response and changes nothing (SA-03).
- **Same key, different body:** returns 409 `IDEMPOTENCY_CONFLICT`. Bodies are compared by a hash of the normalised body, stored on the Opportunity.
- **Order of work:** the Opportunity is created first, so its unique `requestId` lets exactly one of several concurrent requests claim the key; only that request then matches or creates the Person and links it. A retry waits up to 5 seconds for the link and then replays (200). If the Lead is still unlinked, the retry finishes it itself (201) only when it is over 30 seconds old, so its first request must have given up; otherwise it answers 503 `UPSTREAM_UNAVAILABLE` so the caller retries. **Known limit:** if the first request fails after creating the Opportunity and the caller never retries, a Lead without a Person stays in Twenty.

#### `PUT /v1/people/{externalId}`

The ETL upserts a customer.

- **Body:** `fullName` (required), `phone` (required), `nationalId`, `email`, `dateOfBirth`, `province` (one of the 34 province codes, e.g. `HO_CHI_MINH`).
- **Behaviour:**
  - If a Person has this `externalId`, update it. The ETL is the source of truth for these fields, so they are overwritten.
  - Only fields whose value differs are written, so a repeat writes nothing.
  - A field that is not sent keeps its stored value: the ETL cannot clear a field in the MVP, so a bad file cannot wipe data.
  - Otherwise, run matching (5.3). On **existing**, set `externalId` on that Person and overwrite the given fields, which joins a lead-created Person to the customer record. On **new** or **ambiguous**, create the Person with `externalId`.
  - A matched Person who already holds a **different** `externalId` is another customer: the match counts as **ambiguous**, never an adoption.
  - A `nationalId` that already belongs to another Person is left off and the Person is flagged for review (as in 5.3), so the daily repeat neither fails nor writes.
  - "Same result" means the same Person: a repeat of a create answers `match: externalId`.
  - Known limit: two concurrent requests with different customer IDs matching the same Person can both adopt it; the later one wins.
- **200 or 201:** `{ "personId", "match": "externalId" | "new" | "existing" | "ambiguous", "result": "created" | "updated" | "unchanged" }`. `result` lets the pipeline count unchanged People on a rerun (SA-03).
- Sending the same body twice gives the same result and changes no values.

#### `PUT /v1/financial-accounts/{accountNo}`

The ETL upserts one account.

- **Body:** `holderExternalId` (required), `productType`, `productName`, `status`, `limitOrPrincipal`, `outstandingBalance`, `nextDueDate`, `daysPastDue`, `lastPaymentDate`, `lastPaymentAmount`, `openedDate`.
- **Behaviour:** Find the holder by `externalId`. If there is no such Person, return 422 `PERSON_NOT_RESOLVED`. Create or update the account. Set `lastSyncedAt` to now **only when a value changed**, so a repeat leaves the timestamp alone (SA-03).
  - As for People, a value that is not sent keeps what is stored, and only changed values are written.
  - A different `holderExternalId` moves the account to that Person.
- **200 or 201:** `{ "financialAccountId", "result": "created" | "updated" | "unchanged" }`

#### `POST /v1/financial-accounts:batch`

The ETL loads many accounts at once.

- **Body:** `{ "batchId": "…", "records": [ …up to 500 bodies like the single PUT, each with accountNo… ] }`
- **Behaviour:** Each record is checked and upserted independently. One bad record never stops the others (SA-02).
- **200:**
  ```json
  { "batchId": "…", "received": 500, "created": 480, "updated": 10, "unchanged": 5, "rejected": 5,
    "rejects": [ { "index": 12, "accountNo": "…", "code": "PERSON_NOT_RESOLVED", "message": "…" } ] }
  ```
- If more than 500 records are sent, or the envelope is malformed, the whole batch is refused with 422 and nothing is written.
- A record whose `accountNo` appears earlier in the same batch is rejected (`VALIDATION_FAILED`); only the first loads.
- A failure of Twenty itself (503) fails the whole call, and no further records are taken. Resending is safe, since every record is an idempotent upsert; records written before the failure then come back `unchanged`, so the day's report undercounts `created` and `updated` by that many (known limit).
- Measured (F0-30), 500 records on the local stack: new about 6 to 8 seconds, unchanged about 2, updated about 6.

#### `POST /v1/cases`

Creates a Case for a known Person.

- **Header:** `Idempotency-Key` (required).
- **Body:** `person` (exactly one of `{ "id" }`, `{ "externalId" }` or `{ "phone" }`), `type` (required), `subject` (required), `description`, `accountNo` (optional).
- **Behaviour:**
  - The Person must resolve to exactly one existing record. A phone that matches no one or several people returns 422 `PERSON_NOT_RESOLVED`. Cases never create People.
  - If `accountNo` is given, it must exist and belong to that Person; otherwise 422 `VALIDATION_FAILED` on `accountNo`, with the same message either way, so a caller cannot probe which account numbers exist.
  - The Case is created with status Open, no owner, and `openedAt` set to now. Everything is looked up first, so a refused request writes nothing.
  - A phone names a Person only when exactly one Person has it; Cases never guess between People who share a phone.
- **201:** `{ "caseId" }`. Idempotency works as for leads.

### 5.5 What the facade does not do in the MVP

There are no read endpoints and no stage moves or case closes through the API. As a result, the stage and close rules (SA-42, SA-43, CS-38) have no API path yet. They are covered only by the "missing data" views. They will be enforced in the facade once endpoints that move stages exist (ADR 0004).

## 6. Test data

`scripts/seed` generates realistic Vietnamese data with a fixed random seed, so every run produces the same data. People and Financial Accounts are written as a **Daily Extract** and loaded by the pipeline. Leads and Cases are posted to the facade, as web forms and agents would:

- 1,000 People (the customers in the Daily Extract; the Leads add about 280 more, for the new and ambiguous matches)
- about 1,400 Financial Accounts (loans and cards), with about 10% past due
- 300 Leads from mixed sources
- 100 Cases

Everything reaches Twenty **through the facade**, and the data deliberately includes:
- 20 lead phones that match existing People
- 5 ambiguous matches
- 10 bad account records (unknown holder, negative balance, bad date)

The pipeline's report gives the People and account counts; the seed prints the Lead and Case counts.

## 7. Acceptance criteria

The MVP is done when all of these pass on a clean host:

| # | Check | How |
| --- | --- | --- |
| A1 | One command starts Twenty and the facade and applies the App; every container is healthy within 10 minutes | `make up`, then `make check` |
| A2 | `POST /v1/leads` creates a Person and a New Opportunity; the same key again changes nothing; a known phone attaches to the existing Person; an ambiguous match is flagged | e2e test |
| A3 | A batch with known bad records loads the good ones and lists each bad one with a reason; sending it again leaves counts and `lastSyncedAt` unchanged | e2e test |
| A4 | `POST /v1/cases` creates a Case linked to the Person and, if given, the account | e2e test |
| A5 | Each role sees and edits only what section 3 allows; a Sales user cannot open Cases or edit a balance | manual script with one test user per role, results recorded |
| A6 | The seed loads through the facade and the views in 4.5 show the expected records | `make seed`, then a visual check |
| A7 | A2 to A4 run automatically | `make e2e` exits non-zero on any failure |
| A8 | A sales user and a service user each walk through their day (find a lead, assign, move stage; open a case, work it, close it) and record what is missing | short written notes per user |
| A9 | A Daily Extract with known bad rows loads the good ones, lists each bad one in the rejects file, and a second run reports everything unchanged; a missing extract fails the run | `make pipeline-e2e` |

## 8. Open questions

- [ ] Does the pilot need staff to see only their own records? If yes, that requires Twenty's paid Organization plan (ADR 0006).
- [ ] Real values for lead sources, lost reasons, case resolutions and causes, from the sales and service managers.
- [ ] Which web forms will call `POST /v1/leads`, and who changes them?
- [x] ~~Is the ETL owner happy with HTTP upserts, or do they need file drop (SA-02)?~~ A daily file drop loaded by Airflow (ADR 0008).
- [ ] The ETL owner confirms the Daily Extract contract (`etl-design.md` section 3), the 05:00/07:00 times and the 5% reject threshold.
