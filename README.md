# Finance CRM harness

A working CRM for the sales and service teams of a Vietnamese consumer-finance company (loans and cards). It is an MVP: it runs on generated test data, and it exists to prove the data model, the roles and the integration contract before a larger platform is built around them.

It has three parts:

- **Twenty CRM**, self-hosted, which staff use in the browser. We configure it with a Twenty App kept in this repo.
- **An API facade**, a small TypeScript service that outside systems call instead of calling Twenty directly.
- **A Daily Extract pipeline**, built on Apache Airflow, that loads Customers and their Financial Accounts once a day.

Since Phase 1a, the CRM also runs the staff's daily loop: new Leads and Cases are assigned to a member of the right team, deadlines count in working hours and escalate when missed, sales officers work a call list, and stage rules are enforced on screen. It still contacts no customer. See the [Phase 1a specification](docs/specs/phase-1a-spec.md).

This README is for anyone joining the project: a developer, or a technical product owner who wants to run it and find their way around.

## How it fits together

[![System design: callers, the API facade, Twenty and the Airflow pipeline](docs/architecture/system-design.svg)](docs/architecture/system-design.html)

The image is a snapshot. For the interactive version (search, focus on a path, links to the source behind each box), download and open [docs/architecture/system-design.html](docs/architecture/system-design.html) in a browser.

### How data flows

1. **Leads from web forms.** A web form calls `POST /v1/leads` on the facade. The facade finds or creates the Person (by phone, then national ID) and creates an Opportunity in stage New. That Opportunity is the Lead.
2. **Cases from the service desk.** The service desk's systems call `POST /v1/cases`. The facade links the Case to its Person and, if given, to a Financial Account.
3. **The Daily Extract.** Once a day the source system drops its files (`customers.csv`, `accounts.csv`, then `manifest.json` last) into a landing folder. At 05:00 Vietnam time the Airflow pipeline checks them and loads People first, then Financial Accounts in batches, both through the facade. It writes a report and a rejects file for every business date.
4. **Twenty stores and shows it all.** The facade is the only outside caller of Twenty's API. Twenty keeps its data in PostgreSQL, and uses Redis for its cache and its background-job queue, which the Twenty worker runs.
5. **Staff work in Twenty's UI.** Each person has a role (Sales, Service or Manager; Admin for whoever runs the workspace) and uses saved views such as "Unassigned leads", "My cases" and "People to review".

Every outside caller has its own API key (`webform`, `service`, `etl`), and so does the CRM's own App for the Leads staff enter (`crm`), so the facade knows who sent each request and logs it.

### Key design decisions

The full reasoning is in the [architecture decision records](docs/adr/) (ADRs). The short version:

| Decision | Why | ADR |
| --- | --- | --- |
| The MVP is Twenty alone, and sends nothing to customers | Keep the first version small; inbox, telephony and SSO come later | [0001](docs/adr/0001-mvp-is-twenty-only.md) |
| Outside systems call our facade, not Twenty's API | Twenty's generated API changes when fields are renamed, and cannot do "match a Person, then attach" or safe repeatable loads in one call | [0002](docs/adr/0002-api-facade-in-front-of-twenty.md) |
| A Lead is an early-stage Opportunity | One object for the whole sales funnel, so no conversion step can lose data | [0003](docs/adr/0003-lead-is-an-early-opportunity.md) |
| Business rules are checked in the facade only | The free edition of Twenty does not enforce validation rules on screen; "missing data" views cover staff edits | [0004](docs/adr/0004-business-rules-enforced-in-facade-only.md) |
| An ambiguous Person match never merges | A wrong merge would show one customer's balances to another. Instead a new Person is created and flagged for review | [0005](docs/adr/0005-ambiguous-person-match-never-merges.md) |
| No record-level visibility rules | They need Twenty's paid plan; "My leads" is a saved view, not a security rule | [0006](docs/adr/0006-no-row-level-security-in-mvp.md) |
| The Twenty App is applied as the workspace's Custom application | Only that application may declare roles and read-only fields | [0007](docs/adr/0007-app-is-the-workspace-custom-application.md) |
| The Daily Extract is loaded by Airflow, through the facade | Airflow gives retries, a run history, a missing-extract alert and a screen; going through the facade keeps all checks in one place | [0008](docs/adr/0008-daily-extract-loaded-by-airflow-through-the-facade.md) |
| No API gateway (such as Kong) in the MVP | The facade already names callers and traces requests; a gateway costs memory the 2 GB VPS lacks. Revisit with many partners or several backends | [0009](docs/adr/0009-no-api-gateway-in-the-mvp.md) |
| Staff workflows are Twenty workflows in the App | Versioned and tested with the App; no new service on the VPS | [0010](docs/adr/0010-staff-workflows-are-twenty-workflows-in-the-app.md) |
| Managers' settings are records | Changed on screen without a release, never through the workflow editor | [0011](docs/adr/0011-managers-settings-are-records.md) |
| Stage moves go through a button | Enforces stage rules on the free edition | [0012](docs/adr/0012-stage-moves-through-a-button.md) |
| Notifications are Tasks | Twenty has no in-app notifications; email waits for a mailbox | [0013](docs/adr/0013-notifications-are-tasks.md) |
| Colours within Twenty's palette | No brand theming: it would break on every upgrade | [0014](docs/adr/0014-colours-within-twentys-palette.md) |
| Staff screens in Vietnamese | Dropdown values and Tasks have one wording for everyone; menus and fields follow each user | [0015](docs/adr/0015-vietnamese-screens.md) |

## Quick start

### What you need

- Docker with Compose v2, and about 4 GB of free memory
- Node 24.5 or later
- `openssl` (used to generate secrets)
- `make`

### Start the CRM

```bash
make setup     # start the stack, create the admin user and workspace, apply the Twenty App
make seed      # optional: load generated test data (it also starts Airflow)
```

The first `make setup` pulls images and runs database migrations, so give it several minutes. Later runs take seconds. `make setup` creates `compose/.env` with fresh secrets on the way; both it and `compose/workspace.env` are gitignored and must never be committed.

`make seed` loads about 1,000 Customers with about 1,400 Financial Accounts through the pipeline, then posts 300 Leads and 100 Cases to the facade. Run it again and nothing changes. The [runbook](docs/runbook.md#test-data) lists the counts it should print.

### Open it

| What | Address | How to sign in |
| --- | --- | --- |
| Twenty (the CRM) | http://localhost:3000 | The admin email and password are in `compose/workspace.env` (`TWENTY_ADMIN_EMAIL`, `TWENTY_ADMIN_PASSWORD`) |
| API facade | http://localhost:3100 | `GET /health` needs no key. Every `/v1` call needs `Authorization: Bearer <key>`; the callers' keys are in `FACADE_API_KEYS` in `compose/.env` |
| Airflow (the pipeline) | http://localhost:3200 | User `admin`; the password is in `pipeline/.secrets/passwords.json` (created by `make pipeline-up` or `make seed`) |

New staff join through the workspace's invite link, which needs no mail server, and start read-only. An admin then gives them a role and a team: see "Users and roles" in the [runbook](docs/runbook.md).

To check that everything is healthy, run `make check`.

## Everyday commands

Run `make help` for the full list.

| Command | What it does |
| --- | --- |
| `make setup` | Everything from a clean host: `make up`, `make bootstrap`, `make apply` |
| `make up` | Build and start the stack, and wait until every service is up |
| `make apply` | Apply changes to the Twenty App and give the facade its API key. Safe to repeat |
| `make check` | Fail unless the stack, Twenty and the facade are healthy |
| `make users` | List the CRM's users and their roles |
| `make seed` | Load the generated test data. Repeatable |
| `make test` | Unit tests for the facade and the seed generator (no stack needed) |
| `make e2e` | End-to-end tests against the running stack. **It empties People, Opportunities and Companies first** |
| `make e2e-fresh` | Wipe everything, rebuild from scratch, then run `make e2e` |
| `make pipeline-up` / `make pipeline-down` | Start or stop Airflow (stopping keeps its run history) |
| `make pipeline-test` | The pipeline's pytest unit tests (needs Docker, not the CRM stack) |
| `make pipeline-e2e` | Load a known Daily Extract end to end, twice, against the running CRM stack |
| `make ps` / `make logs` | Show service state, or follow the logs |
| `make down` | Stop the stack and keep its data |
| `make reset` | Stop the stack and **wipe all its data**. Then run `make setup` |

Type checks:

```bash
cd facade && npx tsc --noEmit
cd twenty-app && corepack yarn typecheck
```

## Repository layout

| Path | What is in it |
| --- | --- |
| `compose/` | The Docker Compose stack: Twenty server and worker, PostgreSQL, Redis and the facade. Your local `.env` and `workspace.env` are created here |
| `twenty-app/` | The Twenty App: the data model (Person, Opportunity, Financial Account, Case), the roles and the saved views. Applied with `make apply`, never with `twenty app apply` directly ([its README](twenty-app/README.md)) |
| `facade/` | The API facade, in TypeScript with Fastify. The contract is [`facade/openapi.yaml`](facade/openapi.yaml); unit and e2e tests are in `facade/test/` |
| `pipeline/` | The Daily Extract pipeline: an Airflow DAG (`daily_extract`), its own Compose project, a code-mapping config and tests. Extracts land in `pipeline/data/landing/`, reports go to `pipeline/data/out/` |
| `scripts/` | The scripts behind the Makefile: environment setup, workspace bootstrap, applying the App, and the test-data seed (`scripts/seed/`) |
| `docs/` | Runbook, specs, plans, ADRs and the architecture diagram |
| `GLOSSARY.md` | The domain terms this project uses, and the words to avoid |

## Words we use

We use a small, fixed vocabulary. The [glossary](GLOSSARY.md) has the full definitions. The ones you meet first:

- **Person**: anyone the company knows about. A **Customer** is a Person who holds at least one Financial Account.
- **Financial Account**: a loan or card a Customer holds. It comes only from the Daily Extract, and only an Admin can edit it on screen.
- **Opportunity**: one attempt to sell one product to one Person. A **Lead** is an Opportunity in stage New or Contacted.
- **Case**: a customer matter that cannot be answered on the spot.
- **Daily Extract**: the files the source system delivers once a day.

## Read more

- [Runbook](docs/runbook.md): running the stack, configuration, users and roles, the pipeline, test data and troubleshooting.
- [Staff demo](docs/demo/README.md): a two-minute video and a clickable page of a day's work for service, sales and Managers, in Vietnamese, and how to change them.
- [MVP specification](docs/specs/mvp-spec.md): scope, roles, data model, saved views, the facade API and the acceptance criteria.
- [ETL design](docs/specs/etl-design.md): the Daily Extract file contract and how the pipeline runs.
- [Implementation plan](docs/plans/mvp-implementation-plan.md) and [role check](docs/role-check.md).
- [Architecture decision records](docs/adr/).
- [Glossary](GLOSSARY.md).
- [Deployment](docs/deployment.md): running the CRM on a small VPS with Coolify, with the pipeline loading into it from your laptop, and [CI/CD](docs/deployment.md#15-cicd-with-github-actions): the tests that run on every pull request, and an example of a deploy that follows a green `main`.

## About this copy

This is a public copy of a private working repository, without its history, issues and long-term requirements. Numbers such as #71 in the documents and code are issues and pull requests there, and codes such as SA-20 or CM-05 are its requirements.

Everything runs on generated data. The people, phone numbers, identity numbers and amounts here belong to nobody.

## Licence

[MIT](LICENSE). Twenty, Airflow and the other software the stack downloads have their own licences.
