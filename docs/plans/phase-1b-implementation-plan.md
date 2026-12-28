# Phase 1b implementation plan

Dec 24, 2026 · Builds [the Phase 1b spec](../specs/phase-1b-spec.md) · Parent issue #70 · Milestone "Phase 1b"

## Approach

Ten slices in the spec's order (section 9), one pull request each. Every slice ends with something that runs and a test that proves it: unit tests for pure logic, end-to-end tests against the running stack for behaviour. Docs move in the same pull request as the code (OpenAPI contract, `docs/role-check.md`, runbook, glossary, spec).

**Before anything is merged:** a merge to `main` redeploys the VPS and restarts the CRM, so the second memory reading of #67 comes first. Slices can be built on branches meanwhile.

## Where the code goes

```
facade/src/        permissions.ts (caller `crm`), leads/ (owner, referral, import, "matched"), cases/ (card request reason)
twenty-app/src/
├── objects/       lead-import, lead-import-batch, work-order, service-setting
├── fields/        the new Opportunity, Case, Contact attempt and Sales setting fields (spec 4.2)
├── logic/         pure modules with unit tests: csv.ts, import-rows.ts, signed-link.ts, case-status.ts,
│                  work-orders.ts, funded-match.ts, report-figures.ts, signed-link.ts
├── functions/     facade.ts (the one client of the facade); a route, form or scan per behaviour
├── pages/         import, sales-report, service-report: front component, page layout, menu item
└── roles/         extended as each slice needs
scripts/           backup.sh; apply.mjs sets the App's secrets; seed/ gains history
deploy/            the `crm` caller's key
facade/test/e2e/   one test file per slice; roles.test.ts extended
```

## Step 0: Spikes

Answers are in [spike-results.md](spike-results.md), S14 to S22. The last three settled what the spec listed as not proven:

| # | Question | Answer | Slices |
| --- | --- | --- | --- |
| S20 | Can a page download a file? | Yes, by a link to an App route. Files made in the browser are blocked | 4, 9, 10 |
| S21 | Where does the App keep its facade key? | A secret application variable, set by `make apply` | 3 |
| S22 | Can CSV export be limited to managers? | Yes, by one permission on the Manager role | 10 |
| S23 | How fast does an import run on the VPS? | **65 to 75 rows a minute** while sending; 1,000 rows in 31 minutes on Dec 24, 2026. The owner confirmed that nothing restarted | 4 |

Two rules follow from the spikes and hold in every slice:

- **`make apply` never deletes.** Anything a slice drops from the App (a view, a function, a permission) is also added to `scripts/lib/retired.mjs`. `--prune` is not an option: it tries to delete Twenty's own Member role.
- **Every event handler in a page catches and shows its own errors.** Twenty shows nothing otherwise.

## The slices

Each is a sub-issue of #70 with the label shown. "Blocked by" is a GitHub issue dependency.

### 1. Backups and the restore steps · `ready-for-agent` · #71

Spec 5.1. The repository gets the script and the steps; the owner creates the bucket and changes the VPS.

- [ ] `scripts/backup.sh` dumps the database, archives the uploaded files, copies both to S3-type storage and deletes local copies older than 14 days
- [ ] The script fails loudly: any failed step ends with a non-zero exit, and a dump that `pg_restore -l` cannot read is never uploaded
- [ ] A failed or missing copy is noticed; the runbook names how the owner is told
- [ ] `docs/deployment.md` section 13 has the owner's steps: the private bucket and its key (kept in Coolify or on the VPS, never in Git), the nightly schedule, retention in the bucket
- [ ] The restore steps of spike S19 are written there, with the uploaded files included, and tried on the local stack from a copy in S3-type storage
- [ ] **Owner:** the bucket exists, the schedule is on, and one restore from the VPS's off-server copy gives the same record counts (C1)

Covers: gap G3; C1. Blocked by: nothing. Its last box needs the owner's choice of storage.

### 2. Walk-through fixes · `needs-info` · #72

What the walk-through (#48) finds. Its content is written into this issue when the notes are in. Findings that need a decision go back to the owner; large ones become their own issue.

- [ ] Every finding in #48's notes is listed here as fixed, moved to a named slice, or declined with the reason
- [ ] Each fix has a test, or a line in the manual script for screens

Covers: B14. Blocked by: #48.

### 3. New Lead by hand, and Referral · `ready-for-agent` · #73

Spec 5.2, 5.4, 6; ADR 0016. Brings in the App's own facade key, which slice 4 also uses.

- [ ] The OpenAPI contract is changed first: caller `crm`, the optional fields of `POST /v1/leads`, the "matched" answer. Existing callers see no change
- [ ] Caller `crm` may call `POST /v1/leads` only; any other caller sending its fields gets a validation error
- [ ] `make env` adds a `crm` key to an existing `compose/.env`; `make apply` puts it into the App's secret variable; `deploy/docker-compose.yml`, `scripts/apply-vps.sh` and `docs/deployment.md` do the same for the VPS
- [ ] For `crm`, the facade looks for an open Lead or deal of the same Person and product **before** writing. If there is one it answers "matched" with its owner, and neither creates nor changes a Person. Repeating a request that created a Lead still answers with that Lead
- [ ] **New lead** form: an officer's Lead is theirs, even over their limit; a manager's is routed unless they pick an owner; the First-contact deadline starts at once in both cases
- [ ] **Refer to sales** on a Person: the Lead has source Referral, the referrer and the reason, and is routed; the Service role still cannot edit deals
- [ ] The owner and referrer come from who is signed in, never from the request body, unless a manager picks an owner
- [ ] The facade being down gives a clear message and creates nothing
- [ ] e2e (C2, C6)

Covers: SA-11, SA-14; C2, C6. Blocked by: nothing.

### 4. Lead import and the Import pool · `ready-for-agent` · #74

Spec 5.3; ADR 0017.

- [x] Lead import and Lead import batch objects, with section 3's permissions; batches hidden from staff
- [x] `csv.ts` and `import-rows.ts` unit-tested: quotes, commas and line breaks inside a value, a byte-order mark, Windows line endings, Vietnamese text, blank rows, a repeated header
- [x] **Import leads** page, managers only: file, column mapping, defaults for the whole file, preview, Start. A file over 5,000 rows is refused before anything is saved
- [x] The import and download routes check the caller is a Manager or Admin (C13)
- [x] The scheduled function sends rows one at a time, stops before its time limit and carries on. Two runs at once do not both send the same batch
- [x] Each row ends as created, matched or rejected; the counts add up to the rows; stopping the worker part-way loses and repeats nothing (C3)
- [x] A batch's rows are emptied once processed. The rejected list holds row numbers and reasons only, and downloads as CSV by a signed link (S20)
- [x] Imported Leads are marked as in the pool **when they are created**, so routing on arrival, the catch-up scan, the unassigned view and the first-contact scan all leave them alone
- [x] `planHandOut` in `logic/routing.ts` unit-tested; every 5 minutes, after new Leads, the oldest pool Leads go to officers in turn within their limit less the free places (C4). First-contact deadlines start then
- [x] One Task per import to the Team lead. The pool is a view with its waiting time
- [x] **With the owner's go-ahead:** a 1,000-row import on the VPS finishes with nothing restarted; the pace goes into `spike-results.md` as S23 (C5)

Covers: SA-07, gap G9; C3, C4, C5. Blocked by: 3.

### 5. Case status: close, pause and reopen · `ready-for-agent` · #75

Spec 5.5; ADR 0018.

- [x] `case-status.ts` unit-tested: the allowed moves; the deadline moved by the working time paused, across a night, a weekend and a Holiday; a pause that starts or ends outside working hours
- [x] **Change status** offers only the allowed moves, asks for a resolution and a cause to close, and for a reason to reopen
- [x] `status`, `resolution`, `cause` and `closedAt` are read-only for Service and Manager, on screen and through the API (C7, first half)
- [x] The deadline scan skips paused Cases; an overdue Case stays overdue while paused
- [x] Closing sets `closedAt` and `closedInTime`; reopening keeps the old resolution and cause in a note, starts a full new deadline, clears the warning and overdue flags, and routes again if the owner is unavailable
- [x] Each change leaves a note naming who made it
- [x] The "Cases missing close data" view is kept only if it can still find something; otherwise it is retired
- [x] e2e (C7 in part, C8)

Covers: CS-33, CS-38, CS-39 (by hand); C7 in part, C8. Blocked by: nothing.

### 6. Work orders and urgent cards · `ready-for-agent` · #76

Spec 5.6; ADR 0019.

- [x] Work order and Service setting objects, two more Team kinds, the Case status "waiting on back office", and placeholder settings and staff for the two Teams
- [x] `work-orders.ts` unit-tested: deadlines in working hours, and urgent ones day and night, on a Sunday and a Holiday too
- [x] **Raise work order** routes to the Team in turn within its members' limits and moves the Case to "waiting on back office"; the Case's clock keeps running
- [x] A Case marked Lost or Stolen, on screen or by `POST /v1/cases`, raises one urgent Block card Work order within 1 minute, and never a second one
- [x] Nobody free: it goes to the Card operations Team lead
- [x] The Case page lists its Work orders, and shows "Card not confirmed as blocked" until the urgent one is Done
- [x] Done needs a result. The last open one finished puts the Case back in progress and gives its owner a Task
- [x] A Case with an open Work order cannot be closed (C7, second half)
- [x] Past its deadline: marked overdue, with one Task to the Team lead
- [x] A Work orders view for the two Teams' members, and e2e (C9)

Covers: CS-36, CS-40; C7 in part, C9. Blocked by: 5.

### 7. Funded by import · `ready-for-agent` · #77

Spec 5.7; ADR 0020.

- [x] `funded-match.ts` unit-tested: one to one, several deals, several accounts, an account opened before the deal, an account already linked, a different product
- [x] The scan links one matching account and moves the deal to Funded; anything ambiguous gives one manager Task, once, and no move
- [x] **Move stage** offers Funded only to managers, who must pick an account of that Person; the route refuses anyone else (C10)
- [x] The scan reads in pages, and a 500-account batch arriving at once does not make it overrun
- [x] e2e (C10)

Covers: SA-47 (without the message); C10. Blocked by: nothing.

### 8. Times and flags for reporting, and seeded history · `ready-for-agent` · #78

Spec 4.2, 7.

- [x] Each stage's time is written once, whichever way the stage changed: Move stage, an outcome, the failed-attempt limit, the Funded scan. A skipped stage takes the time of the next one reached
- [x] `lostFromStage`, `firstAssignedAt`, `firstContactAt`, `firstContactMinutes` in working hours, `firstContactResult`, and `reached` on a Contact attempt are set as spec 5.8 counts them; a Lead reassigned for a missed deadline is Late for good
- [x] The fields are read-only for staff
- [x] `make seed` creates about three months of deals, Contact attempts, closed Cases and Work orders with their times; a second run changes nothing
- [x] The runbook has C12's hand check of 20 Leads
- [x] e2e for each path a stage can change by

Covers: SA-70, SA-71, SA-73, SA-74 (their data), CS-72; C12. Blocked by: 4, 5, 6, 7.

### 9. Sales report · `ready-for-agent` · #79

Spec 5.8; ADR 0021.

- [x] `report-figures.ts` unit-tested on a small fixed set, an empty period and a period with no reached stage included
- [x] One page, managers only, with one row of filters (period, Team, owner, source, product) over every figure: funnel, time to first contact, time in the pool, lost deals, officer activity
- [x] The figures are counted on the server and the route checks the role; the page never receives a customer's name or phone
- [x] The page says that recent months are still rising, and that deals from before the release have no stage history
- [x] Each table exports as CSV with the filters in force, by a signed link that expires within a minute
- [x] A value that begins like a formula (`=`, `+`, `-`, `@`) is made harmless in every CSV
- [x] The files open in Excel, set to Vietnamese, with Vietnamese text intact and each value in its own column (tried in Excel for Mac)
- [x] The page answers within 5 seconds on the seeded data
- [x] "Waiting for documents" is a Twenty view, longest first
- [x] e2e: each figure equals a separate count, with and without filters (C11, sales)

Covers: SA-70 to SA-74, CM-10, CM-13; C11 in part, C13. Blocked by: 8.

### 10. Service report and the complaints register · `ready-for-agent` · #80

Spec 5.8. Uses slice 9's filters, export and page frame.

- [x] Cases within deadline by type and owner, judged on the latest closing; open Cases by age and owner, with those waiting on the back office
- [x] The same filters, role check and export as the Sales report, with case type in place of source and product
- [x] **Complaints register** is a Twenty view: cause, owner, opened, closed, outcome
- [x] The Manager role may export views to CSV; Sales and Service may not, checked in `roles.test.ts` (S22)
- [x] e2e: each figure equals a separate count (C11, service)

Covers: CS-49, CS-72, CS-75, CM-10, CM-13; C11 in part, C13. Blocked by: 9.

## Sequence

```
1 backups (any time; accepted once the storage is chosen)
2 walk-through fixes ◄── #48

3 new Lead, referral ──► 4 import and pool ──┐
5 Case status ──► 6 Work orders ─────────────┼──► 8 times, history ──► 9 Sales report ──► 10 Service report
7 Funded by import ──────────────────────────┘
```

3, 5 and 7 do not depend on each other. The spec puts the walk-through fixes early so that staff see their own points answered first; nothing else waits for them.

## Acceptance rows to slices

| Row | Slice | Row | Slice |
| --- | --- | --- | --- |
| C1 | 1, with the owner | C9 | 6 |
| C2 | 3; timed at the walk-through | C10 | 7 |
| C3 | 4 | C11 | 9, 10 |
| C4 | 4 | C12 | 8; run in Accept with the sales manager |
| C5 | 4, on the VPS with the owner's go-ahead | C13 | 3, 4, 5, 6, 9, 10 |
| C6 | 3 | C14 | every slice keeps `make e2e-fresh` green |
| C7 | 5, 6 | C15 | Accept |
| C8 | 5 | | |

## Risks

| Risk | Effect | Mitigation |
| --- | --- | --- |
| An import exhausts the VPS's memory | The CRM restarts during the day | One row at a time; the run stops before its limit; C5 is measured before staff use it, and the pace can be lowered |
| Two scheduled runs overlap | A row or Work order handled twice | Each batch is claimed before it is sent; each row has a fixed request ID; every scan acts only on records not yet marked |
| Pool Leads are picked up by today's routing or catch-up scan | The pool empties into "nobody free" Tasks | The pool mark is set at creation, and an e2e test covers each scan |
| A signed download link is passed on | Someone else downloads a report | It expires within a minute and names one report; report files hold no customer names or phones |
| The new read-only fields break an existing screen or test | Agents cannot finish a Case | Slice 5 replaces every place that edits them in the same pull request |
| The VPS is given the App without the new key | New lead, Referral and import fail there | `scripts/apply-vps.sh` refuses to apply when the `crm` key is missing |
