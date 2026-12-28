# ETL design: the Daily Extract pipeline (MVP)

Dec 3, 2026. Decided in a design session with the product owner; see ADR 0008. It extends `mvp-spec.md` section 5 (the facade) and replaces its "file drop, import screen and missing-batch alert are out of scope" line for the MVP.

## 1. Two ways in

| What | Arrives | Path |
| --- | --- | --- |
| Leads from web forms and other channels; later Cases | as they happen | the channel calls the facade directly (`POST /v1/leads`, `POST /v1/cases`) |
| Customers and their Financial Accounts (balances, days past due, payments) | once a day, as the **Daily Extract** | the Airflow pipeline reads the files and calls the facade (`PUT /v1/people/{externalId}`, `POST /v1/financial-accounts:batch`) |

```
 source system ──(CSV + manifest)──► landing/YYYYMMDD/ ──► Airflow DAG ──(etl key)──► API facade ──► Twenty
 web forms ─────────────────────────────────────────────────────(webform key)──────►     ▲
```

The pipeline never writes to Twenty directly (ADR 0002). It does extract, checks and batching. The facade does validation, Person matching (5.3), "unchanged" detection and writing.

## 2. Where it runs

- `pipeline/` in this repo, run as its own Compose project, `crm-pipeline`. It is separate from the CRM stack (`crm`), and could move to another host by changing one setting.
- Apache Airflow 3 with the LocalExecutor and its own small PostgreSQL for Airflow's metadata.
- It reaches the facade at `FACADE_URL` (default: the host's port 3100) with the facade's `etl` caller key from `compose/.env`.
- The landing folder is mounted into Airflow: `pipeline/data/landing/`. Reports and rejects go to `pipeline/data/out/YYYYMMDD/`. `pipeline/data/` is gitignored.
- `make pipeline-up`, `make pipeline-down`, `make pipeline-test` and `make pipeline-e2e` drive it. The Airflow UI is on port 3200.
- **Business date:** the run that starts at 05:00 on day D+1 loads the extract for business date D, in `landing/D/`. In Airflow, D is the run's logical date.

## 3. The Daily Extract contract

One folder per business date, `landing/YYYYMMDD/`, holding three files.

- **Format:** CSV in UTF-8 (a BOM is tolerated), comma-separated, with a header row and RFC 4180 quoting.
  - Dates: `YYYY-MM-DD`.
  - Money: whole VND with no separators.
  - An empty cell means "no value": the field is not sent, and the CRM keeps what it has. Clearing a field is not supported in the MVP.
- **`customers.csv`**: `customer_id, full_name, phone, national_id, email, date_of_birth, province`.
  - Required: `customer_id`, `full_name`, `phone`.
- **`accounts.csv`**: `account_no, customer_id, product_type, product_name, status, limit_or_principal, outstanding_balance, next_due_date, days_past_due, last_payment_date, last_payment_amount, opened_date`.
  - Required: `account_no`, `customer_id`.
  - `customer_id` is the holder.
- **`manifest.json`**, written **last**:

  ```json
  { "businessDate": "2026-12-03", "files": { "customers.csv": { "rows": 1000 }, "accounts.csv": { "rows": 1400 } } }
  ```

  The pipeline waits for the manifest, never for the CSVs, so it never reads a half-copied file. Row counts that differ from the manifest fail the run. This is the envelope check of SA-02.
- **Codes are ours:**
  - `product_type`: `LOAN` or `CARD`
  - `status`: `ACTIVE`, `CLOSED` or `WRITTEN_OFF`
  - `province`: one of the 34 province codes, e.g. `HO_CHI_MINH`, matching the Person `province` field

  If the real source uses other codes, a mapping table in `pipeline/` config translates them in the transform step. The facade accepts only our codes. For the MVP, generated files already use our codes.
- **A full snapshot.** Every Customer and every Financial Account, every day.
  - A record missing from the extract is **left as it is**. An account closes only when it arrives with `status: CLOSED`.

## 4. The DAG: `daily_extract`

Scheduled daily at **05:00 Asia/Ho_Chi_Minh**, one run per business date. The times are placeholders for the ETL owner to confirm.

1. **Wait for the manifest** until **07:00** on the morning after the business date. If it hasn't arrived, the run fails with "Daily Extract missing" (SA-05). A rerun after 07:00 does not wait.
2. **Check the envelope:**
   - the manifest's business date matches the run
   - both files exist with the expected header
   - the row counts match

   Any failure fails the run, and nothing is written.
3. **Read and check rows.** Rows Airflow cannot read (wrong number of cells, a bad encoding) become `UNREADABLE_ROW` rejects; a Customer row without a `customer_id` is rejected too, since it has no URL to go to. The facade does every field check. Rows are numbered from 1, the first row after the header.
4. **Load People first:** one `PUT /v1/people/{customer_id}` per Customer, 8 at a time. It retries on 503 with backoff.
5. **Load Financial Accounts:** `POST /v1/financial-accounts:batch` in chunks of up to 500 (at most about 8 seconds per chunk, measured in #9). After a 503 the chunk is resent whole; records it had already written then count as `unchanged`, so a day with retries undercounts `created` and `updated` in the report. `batchId` is `YYYYMMDD-accounts-NNN`. It retries on 503.
6. **Write the report and the rejects.** Then decide the run's outcome:
   - **Failed:** more than **5%** of all rows were rejected (a placeholder threshold), which signals a problem upstream. A rejected Customer also rejects each of their accounts (`PERSON_NOT_RESOLVED`), so one bad Customer row counts once per account it holds.
   - The report and rejects are written even when an earlier step failed, with what had loaded and `outcome: failed`. A run first clears the day's earlier outputs.
   - **Succeeded:** otherwise, even with some rejects (SA-02).

Rerunning a date is safe. Every facade call is an idempotent upsert, and repeats come back `unchanged`, with `lastSyncedAt` untouched (SA-03).

## 5. Outputs

- **`out/YYYYMMDD/report.json`** holds the business date, the start and end times, and, separately for People and for Financial Accounts:
  - received, created, updated, unchanged, rejected
  - the People matches: externalId, existing, new, ambiguous
- **`out/YYYYMMDD/rejects.csv`**: `file, row, key, code, message`, where `key` is the customer ID or account number. **It never includes a phone, national ID, name or amount.**
- **The import screen (SA-04)** is the Airflow UI: one DAG run per business date, with its status, timings, task logs and the report. Recording imports inside Twenty is a pending item in the implementation plan.
- Steps hand their counts and rejects to the report through files in `out/YYYYMMDD/steps/`, never through Airflow's metadata or logs, since rejects carry customer IDs and account numbers.
- **Alerts (SA-05, and a run that fails for any reason)** show as a failed run in the Airflow UI. If `ALERT_WEBHOOK_URL` is set, a short message also goes to it (Slack, Teams or similar). The message holds the date, the reason and the counts, never personal data.

## 6. Testing

- **pytest unit tests** cover the pipeline's pure steps:
  - reading and checking the manifest and CSVs
  - code mapping
  - building facade requests from rows
  - merging rejects and building the report
  - the 5% rule
- **One end-to-end test, `make pipeline-e2e`,** runs against the running CRM stack:
  1. It drops a known extract with known bad rows (an unknown holder, a negative balance, a bad date, an unreadable row).
  2. It runs the DAG for that date with `airflow dags test`.
  3. It checks the report counts, the rejects file, and the records in Twenty.
  4. It runs the same date again and expects everything `unchanged`, with `lastSyncedAt` untouched.
- A missing manifest makes the run fail at its deadline. The test uses a short deadline.

## 7. Scaling notes

- The MVP volume is about 1,000 People and 1,400 accounts.
- People go one request each. Beyond roughly 100,000 Customers a day, add `POST /v1/people:batch` to the facade or move to a changes-only extract (ADR 0008).
- Phase 3 adds card statements (monthly) and repayments (daily) to the same extract and DAG (CO-01). Collections actions then wait for the day's run to succeed (CO-13).
