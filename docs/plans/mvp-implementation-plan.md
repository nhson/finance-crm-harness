# MVP implementation plan

Dec 3, 2026 · Builds [the MVP spec](../specs/mvp-spec.md)

## Approach

We build in thin vertical slices. Step 0 runs spikes to settle the few facts about Twenty that the spec relies on but hasn't proven. Every later step ends with something that runs and a test that proves it. The facade is written test-first: unit tests for pure logic (phone, matching, validation, hashing), and end-to-end tests against the real stack.

## Repo layout

```
crm-harness/
├── Makefile                  up, down, reset, apply, seed, test, e2e, check
├── compose/
│   ├── docker-compose.yml    twenty-server, twenty-worker, postgres, redis, facade
│   └── .env.example          TWENTY_VERSION pinned, secrets as placeholders
├── twenty-app/               Twenty App (twenty-sdk): objects, fields, roles, views
├── facade/
│   ├── openapi.yaml          the contract
│   ├── src/
│   │   ├── domain/           phone.ts, matching.ts, validation.ts, idempotency.ts (pure)
│   │   ├── twenty/           client.ts: the only code that talks to Twenty
│   │   ├── routes/           leads, people, financial-accounts, cases, health
│   │   └── server.ts
│   └── test/                 unit tests (vitest)
├── scripts/seed/             data generator, loads through the facade
├── tests/e2e/                end-to-end tests against the running stack
├── docs/                     specs, plans, adr
└── GLOSSARY.md
```

## Stack

| Part | Choice |
| --- | --- |
| Twenty | Official `twentycrm/twenty` image, a release tag pinned in `.env`; PostgreSQL 16, Redis 7 |
| Twenty App | `twenty-sdk`, applied with `npx twenty app apply` |
| Facade | Node 22, TypeScript, Fastify; requests validated with zod, kept in step with `openapi.yaml`; `libphonenumber-js` for phones; pino for JSON logs |
| Twenty access | Twenty's REST or GraphQL API, behind `twenty/client.ts` only |
| Tests | vitest for both unit and e2e |
| Seed | TypeScript with `@faker-js/faker` (vi locale), fixed seed |

## Step 0: Spikes (1 to 2 days)

Each spike answers a yes/no question. The answers go into a short note at `docs/plans/spike-results.md`. A "no" changes only the task named in the last column.

| # | Question | If no |
| --- | --- | --- |
| S1 | Can a Twenty App add custom fields to the **standard** Person and Opportunity objects, and change the Opportunity stage options? | Add those fields with a small metadata-API script; the App keeps custom objects and roles |
| S2 | Can a Twenty App declare **saved views** (filters, kanban)? | Create the views by hand once and record the steps in `docs/runbook.md` |
| S3 | Can a role in the App set **field-level** read-only (Financial Account fields) and be restricted to API keys? | Fall back to object-level read-only, which is enough for the spec |
| S4 | Does Twenty enforce `isUnique` on custom text fields, and return a recognisable error on a duplicate? | The facade checks before writing and accepts a small race window, recorded as a known limit |
| S5 | Does Twenty's API offer batch upsert by a unique field, or do we need lookup then create/update per record? | Per-record operations with limited concurrency (5 at a time); measure 500 records |
| S6 | Does Opportunity have a standard `owner` field, or do we add a workspace-member relation? | Add `owner` as a custom relation |
| S7 | How fast does Twenty accept writes (F0-30)? Measure a 500-record batch | If over 30 s, lower the batch limit and note it in the spec |

## Step 1: The stack runs (1 day)

- `compose/docker-compose.yml` follows Twenty's self-hosting compose (server, worker, db, redis) plus a placeholder facade.
- `.env.example` holds the pinned version, a generated `APP_SECRET`, and the database password.
- `make up` starts everything and waits for health checks; `make down` stops it; `make reset` wipes the volumes.
- First-run steps (create the workspace and admin user, generate an API key for the Integration role) are written in `docs/runbook.md`. Anything Twenty lets us script, we script.

**Done when:** on a clean host, `make up` gives a Twenty login page and every container is healthy.

## Step 2: The Twenty App, i.e. the data model (2 days)

- Scaffold with `npx twenty app init twenty-app`.
- Person and Opportunity extensions, Financial Account and Case objects, exactly as in spec section 4, including unique fields and select values.
- Stage options in the spec order. Hide Company from navigation.
- `make apply` runs `twenty app apply`. Running it twice changes nothing.

**Done when:** after `make reset && make up && make apply`, an admin can create each object by hand with every field from the spec.

## Step 3: Roles and views (1 to 2 days)

- Declare the five roles in spec section 3 with `defineRole`. Integration is API-key only.
- Create the Integration API key and put it in `.env` as `TWENTY_API_KEY`.
- Views from spec section 4.5, made by the App or by hand, depending on S2.
- Write `docs/role-check.md`: one row per cell of the role table, with the action to try and the expected result. This is the A5 script.

**Done when:** the role check passes with one test user per role.

## Step 4: Facade skeleton and contract (1 to 2 days)

- Write `openapi.yaml` first: all five endpoints, the error shape and the auth scheme. Send it for review to the tech lead, and to the ETL and web-form owners (F0-41).
- Fastify server with:
  - bearer-key auth (keys from `FACADE_API_KEYS`)
  - a correlation-ID hook
  - pino logs that redact `nationalId`, `accountNo` and `phone`
  - one error handler that produces the spec's error shape
  - `GET /health`, which checks Twenty
- `twenty/client.ts` with only what the routes need: find people by phone, national ID or externalId; create or update a person; create an opportunity; find an opportunity or case by requestId; upsert an account; create a case. Map Twenty errors to `UPSTREAM_UNAVAILABLE` or a duplicate signal.
- Add the facade to Compose. `make test` runs the unit tests.

**Done when:** `/health` answers 200 through Compose, a wrong key gets 401, and the error shape is unit-tested.

## Step 5: Domain logic, test-first (2 days)

Pure functions with no Twenty calls, each with unit tests written first:

- `phone.ts`: normalise to E.164 for Vietnam. Tests cover `0912…`, `+84912…`, `84912…`, spaces and dots, landlines, and invalid numbers.
- `matching.ts`: takes the phone hits and ID hits and returns new, existing(id) or ambiguous(note). Cover every row of spec 5.3, including "phone hits A, ID hits B".
- `merge.ts`: fill empty fields on an existing Person without overwriting. ETL overwrite mode for `PUT /people`.
- `validation.ts`: zod schemas per endpoint, kept in step with `openapi.yaml`. A test loads the OpenAPI examples and checks they pass.
- `idempotency.ts`: a stable hash of the normalised body (sorted keys, normalised phone).

**Done when:** `make test` passes with every spec rule covered.

## Step 6: Endpoints (3 to 4 days)

Build in this order. Each one gets an e2e test in `tests/e2e/` against the running stack before moving on.

1. **`POST /v1/leads`**: match, then create the Person if needed, then create the Opportunity with `requestId` and `requestHash`. Replay with the same key returns 200; a different body returns 409. If two identical requests race, the loser catches the unique violation on `requestId` and returns the winner's response. Tests: new, existing, ambiguous, replay, conflict, invalid phone. *(A2)*
2. **`PUT /v1/people/{externalId}`**: externalId hit means overwrite; otherwise match and adopt or create. Tests: a lead-created Person adopted by the ETL; a repeat changes nothing.
3. **`PUT /v1/financial-accounts/{accountNo}`**: resolve the holder, compare with the stored values, write only on change, and touch `lastSyncedAt` only on change. Tests: created, updated, unchanged, unknown holder.
4. **`POST /v1/financial-accounts:batch`**: check the envelope (at most 500 records), then process records with limited concurrency, reusing the single-record path, and gather the result counts. Tests: a batch with known bad records; a resent batch gives all unchanged with `lastSyncedAt` untouched. *(A3)*
5. **`POST /v1/cases`**: resolve the Person by id, externalId or phone (exactly one, else 422); check the account belongs to that Person; idempotent like leads. *(A4)*

**Done when:** `make e2e` passes on a freshly reset stack (A7).

## Step 7: Seed data (1 day)

- `scripts/seed` generates spec section 6 with a fixed seed. Order: people, then accounts in batches, then leads, then cases.
- Deliberate collisions and bad records are included, and the script prints a summary.
- `make seed` runs against the local facade.

**Done when:** after `make reset && make up && make apply && make seed`, every view in spec 4.5 shows what you'd expect (A6).

## Step 8: Hand-over and user walk-through (1 to 2 days)

- Write `docs/runbook.md` covering start, stop, reset, apply, seed, creating users and assigning roles, rotating API keys, and backup with `pg_dump`.
- Run A5 (the role check) and A8 (a sales user and a service user walk through their day). Record findings in `docs/plans/mvp-feedback.md`.
- Update the spec's open questions with what we learned.
- Optional: `make check` runs health, e2e and a seed sanity count in one go, ready for CI later.

**Done when:** every row of spec section 7 is ticked.

## Step 6b: The Daily Extract pipeline (2 to 3 days)

After the People and batch endpoints (step 6). Design: `docs/specs/etl-design.md`, ADR 0008.

- `pipeline/`: Airflow 3 in its own Compose project, the `daily_extract` DAG, the file contract, the report and rejects files, the missing-extract deadline and the webhook alert.
- pytest for the pure steps; `make pipeline-e2e` against the running stack.
- The seed (step 7) writes a Daily Extract instead of calling the People and account endpoints itself.

## Sequence and effort

```
S0 spikes ─► S1 stack ─► S2 app ─► S3 roles/views ─┐
                    └──► S4 facade skeleton ─► S5 domain ─► S6 endpoints ─► S7 seed ─► S8 hand-over
```

Steps 2–3 (Twenty App) and 4–5 (facade) can run in parallel after step 1. About 13 to 17 working days for one developer, or about 10 for two.

## Risks

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Twenty Apps can't extend standard objects or declare views (S1, S2) | Setup isn't fully in code | Metadata-API script and runbook steps, as the step 0 table says |
| Twenty's write rate is low (S7) | Daily ETL loads are slow | Batch limit tuned to the measurement; this feeds F0-30 |
| Twenty upgrade changes its API | Facade breaks | Version pinned; all Twenty access in `twenty/client.ts`; the e2e run is the upgrade test |
| Staff skip the missing-data views | Bad pipeline data | Managers review them weekly; revisit ADR 0004 after A8 |
| National IDs stored plainly | Fine on generated data, not on real data | No real data before masking and security work (phase 5); stated in ADR 0001 |

## Pending items

Decided as later work. Not in a ticket yet.

| Item | Why it waits | Requirement |
| --- | --- | --- |
| **Import Batch in Twenty:** record each Daily Extract run (date, counts, rejects, status) as a read-only object in Twenty, so managers and the ETL owner see imports without opening Airflow | For the MVP, the Airflow UI and the per-run report file are the import screen. Needs another custom object and a decision on which roles see it. Pick it up if the ETL owner or managers ask | SA-04 |
