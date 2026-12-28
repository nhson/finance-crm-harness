# Finance CRM harness

MVP: self-hosted Twenty CRM configured for sales and service, plus an API facade for external systems. See `docs/specs/mvp-spec.md` and `docs/plans/mvp-implementation-plan.md`.

## Layout and commands

| Path | Contents |
| --- | --- |
| `compose/` | The Docker stack: Twenty, PostgreSQL, Redis, the facade |
| `twenty-app/` | The Twenty App: data model, roles, views. Applied as the workspace Custom application (ADR 0007) |
| `facade/` | The API facade (TypeScript, Fastify). Contract in `facade/openapi.yaml` |
| `pipeline/` | The Daily Extract pipeline (Apache Airflow, its own Compose project). Design in `docs/specs/etl-design.md` (ADR 0008) |
| `scripts/` | Ops scripts behind the Makefile |

- `make setup` builds the stack from nothing (up, bootstrap, apply).
- `make test` runs the unit tests. `make e2e` runs the end-to-end tests against the running stack, and `make e2e-fresh` does both from a wiped stack.
- Run the facade's typecheck with `cd facade && npx tsc --noEmit`. Run the App's with `cd twenty-app && corepack yarn typecheck`.
- The pipeline: `make pipeline-test` (pytest, no stack) and `make pipeline-e2e` (needs the CRM stack). `make pipeline-up` starts Airflow at http://localhost:3200.
- See `docs/runbook.md`.

## How a phase is run

Review, grill, spec, plan, build, accept, close: see `docs/workflow.md`.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues for nhson/finance-crm-harness, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
