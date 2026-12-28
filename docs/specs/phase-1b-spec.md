# Phase 1b specification: enter, measure and close

Dec 24, 2026 · Status: **approved by the owner on Dec 24, 2026** · From the grilling session of Dec 24, 2026 (Q1 to Q22)

## 1. Purpose

Staff enter and import Leads themselves, Cases close properly, deals close when the money is lent, and managers see the results. Backups come first. No customer is contacted by the CRM, and no service is added to the VPS.

It builds on the [Phase 1a spec](phase-1a-spec.md). Terms follow [GLOSSARY.md](../../GLOSSARY.md); the decisions are ADR 0016 to 0021.

## 2. Scope

**In**

| Area | Requirements |
| --- | --- |
| Fixes from the walk-through (#48) | |
| Nightly backup, a copy off the server, a tested restore | gap G3 |
| A Lead typed in by hand | SA-11 |
| Lead import from a file, and the Import pool | SA-07, gap G9 |
| Referral from service to sales | SA-14 |
| Case close, reopen and paused clock | CS-33, CS-38, CS-39 (by hand only) |
| Work orders, and urgent lost or stolen cards | CS-36, CS-40 |
| Deals Funded when their account arrives | SA-47 (without the message) |
| Sales reports | SA-70 to SA-74 |
| Service reports and the complaints register | CS-49, CS-72, CS-75 |
| Filters and export on these reports | CM-10, CM-13 |

**Out**

| Left out | Postpones |
| --- | --- |
| Anything sent to a customer, the welcome message included; campaigns | SA-47 in part, SA-60 to 67 |
| Reopening a Case when the customer replies | CS-39 in part, until the inbox |
| Offers, application statuses from the lending system | SA-06, SA-46, SA-55, SA-56 |
| Call scripts, targets | SA-35, SA-75 |
| A compliance officer's own access to the register | CS-49 in part, until one is named |
| Real customer data | gap G6 |

## 3. Users and roles

Roles are unchanged. Changes to what they may do:

| Object | Sales | Service | Manager |
| --- | --- | --- | --- |
| Lead import | none | none | read; create through the page only |
| Work order | none | read, create, update | read, create, update |
| Service setting | read | read | read, update |
| Case `status`, `resolution`, `cause`, `closedAt` | none | read-only; changed by the button | read-only; changed by the button |
| New Opportunity fields (4.2) | read-only | read-only | read-only |
| Reports pages | none | none | read and export |

- Hiding a menu item is not enough: the import and report routes check that the caller is a Manager or Admin.
- Integration gets no access to the new objects.
- The Manager role gains Twenty's CSV export, needed for the complaints register. It covers every list a manager can read, People included (spike S22).
- `docs/role-check.md` and the e2e role check cover every row.

## 4. Data model

Values marked *placeholder* are the managers' to replace on screen.

### 4.1 New objects

| Object | Fields |
| --- | --- |
| **Lead import** | file name; imported by; status (Waiting, Running, Done, Failed); counts: rows, created, matched, rejected; rejected rows (row number, code, reason: no personal data); started and finished times |
| **Lead import batch** | import; sequence; rows (JSON); done. Holds up to 500 rows, emptied once processed. Hidden from staff |
| **Work order** | title; case; type (System change, Block card); urgent; request key (unique, so nothing is raised twice); Team; owner; status (Open, In progress, Done, Cancelled); description; result; dueAt, overdue, finishedAt |
| **Service setting** (one record) | Back office Team; Card operations Team; Work order hours (*placeholder* 8 working hours); urgent hours (*placeholder* 1 hour, day and night) |

### 4.2 Changes to existing objects

| Object | New fields |
| --- | --- |
| Opportunity | leadImport; inImportPool; referredBy; referralReason; firstAssignedAt; firstContactAt; firstContactMinutes (working); firstContactResult (Waiting, In time, Late); a time for each stage reached (contactedAt, qualifiedAt, applicationAt, approvedAt, fundedAt, declinedAt, lostAt); lostFromStage; financialAccount; fundingReviewAsked |
| Case | cardRequestReason (Lost, Stolen, Other); cardNotBlocked (from a lost or stolen card until its urgent Work order is Done); pausedAt; pausedMinutes; clockStartedAt (when last reopened); closedInTime; reopenedCount; new status "waiting on back office" |
| Contact attempt | reached (set from the outcome) |
| Team | two more kinds: Back office, Card operations |
| Sales setting | free places kept for new Leads (*placeholder* 5) |

## 5. Behaviour

### 5.1 Backups

- Every night: a dump of the database and an archive of uploaded files, kept 14 days on the VPS and copied to private S3-type storage. At most one day of work is lost.
- A failed or missing copy must be noticed: the runbook names how the owner is told.
- One restore is done from the off-server copy, following the steps from spike S19.
- The owner creates the bucket and changes the VPS. The repository holds the script and the steps.

### 5.2 New Lead by hand (SA-11)

A **New lead** form asks for name, phone, product and source, with amount and note optional. The App sends it to the facade (ADR 0016).

- **Officer:** the Lead is theirs, even over their limit.
- **Manager:** it is routed, unless they pick an owner.
- Either way, the First-contact deadline starts at once.
- If the Person already has an open Lead or deal for that product, the form says so, names its owner and creates nothing.

### 5.3 Lead import (SA-07; ADR 0017)

1. A manager opens **Import leads**, chooses a CSV file (UTF-8, up to 5,000 rows) and maps its columns to name, phone, product, source, national ID, email, amount and note. One product and one source can be set for the whole file instead.
2. A preview shows the first rows and what is missing. **Start** saves the rows in batches.
3. A scheduled function sends rows to the facade one at a time. It stops before its time limit and carries on at the next run. Each row's request ID is the import and its row number, so repeating a row creates nothing twice. While the facade cannot be reached, refuses the App's key, or fails on several rows in a row, the import waits and tries again.
4. Each row ends as one of:
   - **Created:** a new Lead in the Import pool.
   - **Matched:** the Person already has an open Lead or deal for that product. Nothing is created.
   - **Rejected:** a value is missing or invalid.
5. At the end one Task gives the counts: to the lead of the Team its Leads go to, or, when they go to more than one Team or to none, to whoever started the import. The import's record keeps the list of rejected rows, which can be downloaded.

**The pool:** every 5 minutes, after new Leads are routed, the oldest pool Leads go to officers in turn. An officer takes them only while their open Leads are fewer than their limit less the free places.

### 5.4 Referral (SA-14)

A **Refer to sales** button on a Person asks for a product and a reason. The Lead gets source Referral, the agent's name and the reason, and is routed as usual. An open Lead or deal for that product is handled as in 5.2.

### 5.5 Case status (CS-33, CS-38; ADR 0018)

**Change status** offers the moves allowed from the current status.

| Move | Effect |
| --- | --- |
| To waiting on customer | The clock pauses; no warning or overdue is raised |
| From waiting on customer | `dueAt` moves later by the working time paused |
| To closed | Needs a resolution and a cause, and no open Work order. Sets `closedAt` and `closedInTime` |
| Reopen | Needs a reason. The old resolution and cause go into a note; the deadline starts again in full; same owner, or routed again if unavailable |

From Open or In progress a Case can go to Waiting on customer or Closed, and from Open to In progress; from Waiting on customer, to In progress or Closed; from Closed it can only be reopened, to Open.

Each change adds a note naming who made it. An overdue Case stays overdue while it is paused.

### 5.6 Work orders (CS-36, CS-40; ADR 0019)

- **Raise work order** on a Case asks for a type and a description. It goes to the Team in the Service setting, to its members in turn within their limits, as Cases do. The Case moves to "waiting on back office"; its clock keeps running. With nobody free it waits unowned, and the Team lead gets a Task.
- While a Work order is open the Case can be neither closed nor moved by hand. A closed Case takes no Work order.
- A card request marked **Lost** or **Stolen**, on screen or by the facade, raises an urgent Block card Work order within 1 minute. If nobody is free, it goes to the Card operations Team lead. Whoever gets it gets a Task.
- The Case shows its Work orders. Until an urgent one is Done, it says **"Card not confirmed as blocked"**.
- **Update work order** starts, finishes or cancels one; its status and result change no other way. Done needs a result. Cancelling an urgent one leaves the warning on the Case until its card request reason is corrected.
- When the last open Work order is Done or Cancelled, the Case returns to in progress and its owner gets a Task.
- A Work order past its deadline is marked overdue and its Team lead gets a Task. The same 5-minute scan repairs what a lost run left behind.

### 5.7 Funded by import (SA-47; ADR 0020)

A scan every 5 minutes takes open deals at Application, In assessment or Approved, and looks for Financial Accounts of the same Person and product type, opened on or after the day the deal was created and not linked to another deal.

- **One deal and one account:** they are linked, and the deal moves to Funded.
- **More than one of either:** a manager gets one Task to choose: the lead of the deal's Team if they are a Manager, otherwise every Manager. Nobody is asked again unless another deal joins.
- **None:** nothing happens.

In **Move stage**, Funded is offered only to managers, who must pick the account: one of that Person's, of the deal's product type, that no Funded deal has. It may have been opened before the deal was entered.

A deal moved back out of Funded keeps its account, so the scan does not fund it again. A manager can still give that account to another deal.

### 5.8 Reports (ADR 0021)

Two pages, **Sales report** and **Service report**, for managers. One row of filters (period, Team, owner, source, product or case type) applies to every figure. Each table can be exported as CSV with the filters in force. Figures are live.

| Figure | How it is counted |
| --- | --- |
| Funnel (SA-70) | Leads created in the period that reached each stage, and the share passing from one to the next. A deal that skips a stage counts as having reached it |
| Time to first contact (SA-71) | From first assignment to the first Contact attempt, in working hours; the share in time. A Lead reassigned for a missed deadline is late. Time in the Import pool is shown separately |
| Lost deals (SA-73) | By reason and by the stage they were lost from |
| Officer activity (SA-74) | Per officer and day: attempts, attempts that Reached the Person, Leads qualified |
| Cases within deadline (CS-72) | Closed Cases by type and owner, judged on their latest closing |
| Open Cases (CS-75) | By age and owner, with those waiting on the back office |

How the Sales report counts:

- **Funnel, first contact, Import pool, lost deals:** the Leads *created* in the period, whatever happened to them since. Lost deals are those that are Lost now. In assessment is not a row: it keeps no time.
- **Officer activity:** calls and qualifications *made* in the period, whenever the Lead was created. A call counts for the officer who made it, a qualified Lead for its owner now.
- **Days** are days in Vietnam; a period is at most 366 days. **Typical times** are the median: half were faster.
- **The Team filter** takes the records of its members and its Team lead as they are now.
- **CSV files** separate values with semicolons, which Excel expects with Vietnamese settings; with commas it put everything in one column. They hold whole numbers only (minutes, hours, percentages): Excel set to Vietnamese can read "5.2" as a date.

How the Service report counts:

- **Closed within deadline:** Cases that are closed now and whose latest closing is in the period. One with no deadline counts in neither side of the share.
- **Open Cases:** all that are open now. The period does not apply, or the oldest would be left out; the other filters do. Age is counted from the opening by the clock: under 1 day, then from 1, 3, 7 and 30 days.
- **Cases with no owner** are in no Team, so a Team filter leaves them out.

How the App keeps the times these figures need:

- **Stages:** each stage's time is written with the first move to it and never again, by Move stage, an outcome, the failed-attempt limit or the Funded scan. A skipped stage takes the time of the next one reached. Lost and Declined say nothing about the stages before them: a Lead lost from New was never Contacted. `lostFromStage` is where the deal was *last* lost from, as its reason is. An Admin's direct edit of the stage keeps no time.
- **First contact:** counted to the time on the first attempt, whatever its outcome. The result is In time or Late by the deadline the attempt met or missed; a Lead whose deadline was missed is Late for good. A Lead that never had a deadline (its source has no policy, or it was given out by hand) has its minutes but no result.
- **Deals from before the release:** a stage they had already reached stays without a time; a Lead that already had an owner gets no first assignment.

Two are Twenty views: **Waiting for documents** (SA-72: deals at Application with an incomplete Checklist, longest first) and **Complaints register** (CS-49: cause, owner, opened, closed, outcome).

## 6. API changes

The contract in `facade/openapi.yaml` is changed before the code. Existing callers see no change.

- A new caller, `crm`, for the App's server code.
- `POST /v1/leads`: optional Person, owner, referrer, referral reason and import reference, accepted only from `crm`. A referral names the Person staff had open, so a relative sharing the phone is never confused with them. For `crm`, an open deal for the same Person and product is returned as "matched" instead of creating a Lead.
- `POST /v1/cases`: optional card request reason, only with type `CARD_REQUEST`.

## 7. Test data

`make seed` also creates about three months of deals, Contact attempts, closed Cases and Work orders with their times filled in, so the reports show realistic figures, and staff for the two new Teams. All of it is generated. These past records are written straight into Twenty with the Admin key: no front door takes a call or a closing from last month. They keep the dates of the first load. Deals from before the release get no stage history.

## 8. Acceptance criteria

| # | Check | How |
| --- | --- | --- |
| C1 | The nightly backup reaches the off-server storage, and a restore from it gives the same record counts | manual script, once on the VPS's copy |
| C2 | An officer creates a Lead by hand in under 30 seconds and owns it; a second one for the same open deal is refused | timed at the walk-through; e2e test |
| C3 | A 1,000-row file ends with the right counts of created, matched and rejected rows; stopping the worker part-way loses and repeats nothing | e2e test |
| C4 | Pool Leads never take an officer past the limit less the free places; a new web Lead goes first; one Task per import | e2e test |
| C5 | A 1,000-row import on the VPS finishes with no service restarted | manual check on the VPS |
| C6 | A referral becomes a routed Lead with its reason and referrer; Service still cannot edit deals | e2e test |
| C7 | Closing without a resolution or a cause, or with an open Work order, is refused; `status` cannot be edited directly | e2e test |
| C8 | A paused Case's deadline moves by the working time paused, across a night and a holiday; a reopened Case gets a new deadline | unit and e2e tests |
| C9 | A stolen card raises an urgent Work order in Card operations within 1 minute, also on a Sunday; finishing it returns the Case to its owner | e2e and unit tests |
| C10 | One matching account moves its deal to Funded; two matching deals give one Task and no move; an officer cannot choose Funded | e2e test |
| C11 | Each figure in 5.8 equals a separate count over the seeded records, with and without filters | e2e test |
| C12 | First-contact times match a hand check of 20 Leads | manual script with the sales manager |
| C13 | Each role reaches only what section 3 allows, routes included | e2e role check |
| C14 | The whole suite passes from a wiped stack | `make e2e-fresh` |
| C15 | A sales user, a service user and a manager walk through their day | written notes in the parent issue |

## 9. Delivery

**Before building** (plan step 0): done on the local stack, spikes S20 to S22. The import's pace on the VPS is measured with C5. Order and blockers are in the [implementation plan](../plans/phase-1b-implementation-plan.md).

**Slices**, one pull request each:

1. Backups and the restore steps (5.1)
2. Walk-through fixes, once #48 is done
3. New Lead by hand and Referral, with the `crm` caller (5.2, 5.4)
4. Lead import and the Import pool (5.3)
5. Case status: close, pause, reopen (5.5)
6. Work orders and urgent cards (5.6)
7. Funded by import (5.7)
8. Times and flags for reporting, and seeded history (4.2, 7)
9. Sales report (5.8)
10. Service report and the complaints register (5.8)

## 10. Open questions

| Question | Who answers | Until then |
| --- | --- | --- |
| Is anyone in Card operations on duty at night and at weekends? | Service manager | Urgent Work orders still count day and night |
| Real values for every placeholder, Phase 1a's included | Sales and service managers | Placeholders, marked as such |
| Real resolutions and causes for Cases | Service manager | The current lists |
| Who is the compliance owner? | Owner | Managers export the register |
| Which storage provider holds the backups? | Owner | Slice 1 cannot be accepted |
