# The Daily Extract is loaded by an Airflow pipeline that calls the facade

Customers and their Financial Accounts arrive once a day as a Daily Extract (CSV files plus a manifest) and are loaded by a small Apache Airflow pipeline, run as a separate system from the CRM. The pipeline only reads, checks and batches the files; it writes through the API facade with its own `etl` key, so validation, Person matching, "unchanged" detection and the read-only rules stay in one place (ADR 0002). Real-time channels (web-form Leads, later Cases) call the facade directly.

## Considered Options

- **The source system pushes Customer changes to `PUT /v1/people` as they happen, Airflow carries only accounts.** Rejected for the MVP: there is no source system to push, and an account could arrive before its holder and be rejected until the next day. One extract, People first, avoids that ordering problem.
- **Airflow writes straight into Twenty's API or its PostgreSQL.** Rejected: it bypasses the facade's checks and the Integration role, and breaks ADR 0002.
- **A changes-only (delta) extract.** Rejected for the MVP: a missed day leaves gaps, and it needs a reliable change marker from the source. A full snapshot heals itself, and the facade's "unchanged" check makes repeats harmless. Revisit at about 100,000 Customers, or add a People batch endpoint.
- **The facade's own scheduler or a cron script.** Rejected: SA-02, SA-04 and SA-05 need retries, a run history, a deadline alert and a screen. Airflow gives all four, and it is where Phase 3's statements and repayments (CO-01) will be added.

## Consequences

- An account or Customer missing from the extract is left as it is: closures come only as explicit `CLOSED` rows, so a truncated file cannot close accounts. The manifest's row counts guard against truncation.
- The Airflow UI is the MVP's import screen (SA-04). Recording each import inside Twenty is a pending item in the implementation plan.
- Airflow is one more system to run (its own Compose project and metadata database), outside the CRM stack.
