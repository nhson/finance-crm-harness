# Runbook

How to run the Finance CRM MVP stack. Backups and restoring: `docs/deployment.md` section 13.

To run it on a VPS with Coolify instead, see `docs/deployment.md`.

## Requirements

- Docker with Compose v2, and about 4 GB of free memory for the stack
- Node 24.5 or later (for the bootstrap script and the Twenty CLI)
- `openssl` (used to generate secrets)

## First run on a new host

```bash
make setup      # = make up + make bootstrap + make apply
```

| Step | What it does |
| --- | --- |
| `make up` | Creates `compose/.env` with fresh secrets if missing (or adds settings it lacks), builds the facade, starts the stack, waits until it is up |
| `make bootstrap` | Creates the admin user, the FinCRM workspace and an Admin API key |
| `make apply` | Applies the Twenty App (`twenty-app/`) as the workspace Custom application. Then sets what an App cannot: the Opportunity stages, Companies hidden from navigation, and Person emails allowed to repeat. Creates the facade's **Integration** API key, and restarts the facade with it |

- `make up` pulls the images the first time, which takes about 5 minutes; after that it takes seconds.
- `make bootstrap` writes `compose/workspace.env`, which is gitignored and mode 600:

  | Variable | Contents |
  | --- | --- |
  | `TWENTY_URL` | server address |
  | `TWENTY_WORKSPACE_ID` | the workspace |
  | `TWENTY_ADMIN_EMAIL` | admin login (default `admin@crm.test`; override with `TWENTY_ADMIN_EMAIL=… make bootstrap`) |
  | `TWENTY_ADMIN_PASSWORD` | randomly generated |
  | `TWENTY_ADMIN_API_KEY` | Admin role, expires in 2099 |
  | `TWENTY_INTEGRATION_API_KEY` | the facade's key, Integration role (added by `make apply`) |

- Open http://localhost:3000 and sign in with the admin email and password from that file.
- Running `make bootstrap` again changes nothing if the saved API key still works, except to delete any of Twenty's demo records still left.

Twenty fills a new workspace with demo People, Companies and Opportunities; `make bootstrap` deletes them (only records Twenty created itself), so the views show only our data. If they are still there, run `make bootstrap` again: it deletes any left.

## Everyday commands

| Command | What it does |
| --- | --- |
| `make up` | Start, or keep running, and wait until healthy |
| `make apply` | Apply changes to the Twenty App; safe to repeat ("No changes" when nothing changed) |
| `make check` | Fail unless every service is up, Twenty's `/healthz` answers, and the facade's `/health` is 200 |
| `make test` | Facade unit tests (no stack needed) |
| `make e2e` | End-to-end tests against the running stack. It **empties People, Opportunities and Companies** first |
| `make e2e-fresh` | `make reset`, `make setup`, then `make e2e`: the whole thing from nothing (about 9 minutes with cached images). Tests that start a scheduled scan by hand first wait until the 5-minute schedule is clear, up to 3 minutes |
| `make users` | List the CRM's users (name, email, role). `EMAIL=someone@example.com make users` shows every field of one user |
| `make ps` / `make logs` | State, and following logs |
| `make down` | Stop, keeping all data |
| `make reset` | Stop and **wipe all data** (database, Redis, files) and `compose/workspace.env`. Test data only. Then run `make setup` |

## Configuration

- `compose/.env` is created from `compose/.env.example` by `make env` (which `make up` runs). It holds:
  - `TAG`: the pinned Twenty version
  - `TWENTY_PORT` and `SERVER_URL`
  - the database password, `ENCRYPTION_KEY` and `APP_SECRET`

  It is gitignored. Never commit it.
- **Twenty's API rate limits** are raised in `compose/docker-compose.yml` (all three pairs of `API_RATE_LIMITING_*` settings Twenty reads: 30,000 requests a minute, 1,000 a second) because the defaults (100 a minute) throttle ETL batches and the seed. When Twenty does answer 429, the facade returns 503 `UPSTREAM_UNAVAILABLE`, so callers retry.
- **The facade** listens on port 3100 (`FACADE_PORT`). Its callers' keys are in `FACADE_API_KEYS` as `name:key,name:key` (`webform`, `etl`, `service` and `crm` are generated; `make env` adds a caller added since, keeping existing keys). Give each outside system its own key. To change a key, edit it and run `make up`.
- **What each key may call** is set in `facade/src/permissions.ts`, one line per caller: `webform` creates Leads, `etl` loads People and Financial Accounts, `service` creates Cases, `crm` (the CRM's own App) creates Leads for staff. Any other call with a valid key gets 403 `FORBIDDEN` and writes nothing. To connect **a new outside system**: add `name:key` to `FACADE_API_KEYS` (`openssl rand -hex 24` makes a key; on the VPS, a new Coolify variable), add a line for `name` with its routes to `permissions.ts`, mark those routes' `x-callers` in `facade/openapi.yaml` (a unit test compares the two), then deploy. A name with no line may call nothing.
- **Upgrading Twenty:** change `TAG` in both `compose/.env.example` and `compose/.env`, and bump the `twenty`, `twenty-sdk` and `twenty-client-sdk` versions in `twenty-app/package.json` to match. Then run `make up` and the full test suite. Never use `latest`.
- To reach Twenty from another machine, set `SERVER_URL` to the address users will type, then run `make down && make up`.

## Users and roles

- **Adding a person** needs no mail server:
  1. As an admin, copy the workspace's invite link under Settings → Members and send it to them by chat. Do not use the invitation by email: with no mail server, nothing is sent. They sign up with an email address and a password of their choice; the address is not verified.
  2. At first sign-in Twenty shows a few pages once: skip connecting a mailbox, then confirm the name. If someone is held on **Invite your team** (Mời đội của bạn), where Skip does nothing, no admin has passed that page in this workspace yet: sign in once as an admin and skip it. `make bootstrap` does this on a new workspace.
  3. They start as **Member**, which can read but not change anything. Give them their role under Settings → Members: Manager, Sales or Service (`docs/specs/mvp-spec.md` section 3). Only give Admin to whoever runs the workspace.
  4. In **Team memberships** (Settings folder in the sidebar), add a row with their Team, their limit of open Leads or Cases, and Available on. Without one, no Lead or Case is assigned to them.
  5. In **Teams**, check that each Team has a lead: escalations go to them.
- **Keep the invite link private.** Anyone who has it can join and read the CRM. Switch it off under Settings → Members once everyone has joined.
- **Who has access:** `make users` lists every user with their role. Against the VPS: `SERVER_URL=https://crm.<host> WORKSPACE_ENV_FILE=<the VPS workspace file> node scripts/users.mjs`.
- **The admin password** is `TWENTY_ADMIN_PASSWORD` in `compose/workspace.env`. Twenty keeps only a hash of it, so a lost one can only be reset: **Forgot password** on the sign-in page sends a reset link, and with no mail server configured Twenty writes that email to the worker's log (`make logs | grep reset-password`). The link expires after a few minutes. After a change, put the new password into `TWENTY_ADMIN_PASSWORD`: `make apply` signs in with it.
- **Member stays read-only:** `make apply` sets this, every time it runs.
- **The role check:** `make e2e` signs in one test user per role and tries everything in `docs/role-check.md`. It removes its users afterwards; any it leaves behind are named `role-check-…@example.test` and can be removed under Settings → Members.
- **The saved views** (Unassigned leads, My call list, My leads, My pipeline and Team pipeline (Loans, Cards), the Pipeline list, Missing data, Unassigned cases, My cases, Work orders, Cases without a Person, People to review) come with the App and appear in everyone's sidebar: Twenty has one sidebar for the workspace, grouped in folders. An item is hidden from a role that cannot read its object: Sales does not see the Case views, but Service sees the Sales and Team folders. The "missing data" ones stand in for checks Twenty cannot make on screen (ADR 0004), so a manager should look at them regularly.

## The Daily Extract pipeline

A separate Airflow system (`pipeline/`, Compose project `crm-pipeline`) loads the Daily Extract through the facade every morning. Design: `docs/specs/etl-design.md`.

| Command | What it does |
| --- | --- |
| `make pipeline-up` | Create `pipeline/.env` and the admin password if missing, build and start Airflow. It needs the CRM stack running, for the facade |
| `make pipeline-down` | Stop Airflow, keeping its run history |
| `make pipeline-up-vps` | Run this Airflow against the VPS's facade instead of the local one (`docs/deployment.md` section 10); `make pipeline-up` switches back |
| `make pipeline-test` | The pipeline's pytest unit tests (no stack needed) |
| `make pipeline-e2e` | Load a known extract with bad rows, check the report, rejects and records in Twenty, rerun it and expect everything unchanged, and check that a missing or broken extract fails with an alert. It pauses the DAG while it runs |

- **The Airflow UI:** http://localhost:3200 (`AIRFLOW_PORT`), user `admin`, password in `pipeline/.secrets/passwords.json`. Each business date is one run of the `daily_extract` DAG, with its steps, their logs and timings. This is the import screen (SA-04).
- **When it runs:** at 05:00 Vietnam time, for the business date before. It waits for the extract until 07:00, then fails with "Daily Extract missing". A rerun after 07:00 does not wait, so drop the files first.
- **Dropping an extract:** put `customers.csv` and `accounts.csv` in `pipeline/data/landing/YYYYMMDD/` (the business date), then `manifest.json` **last**. File formats: `docs/specs/etl-design.md` section 3.
- **Reading a run:** `pipeline/data/out/YYYYMMDD/report.json` holds the counts, and `rejects.csv` holds one line per rejected row: file, row number (1 is the first row after the header), key, code and reason. No personal data is written to either.
  - `UNREADABLE_ROW`: the row has the wrong number of cells, or is not UTF-8.
  - `VALIDATION_FAILED`: the facade refused a value; the message names the field.
  - `PERSON_NOT_RESOLVED`: the account's holder is not in the CRM. Often their customer row was rejected too.
- **A failed run:** open it in the UI and read the failed step's log. The common causes:
  - `wait_for_extract`: no manifest by 07:00.
  - `check_extract`: the envelope is wrong (date, a file, a header, or row counts), and nothing was written.
  - `write_report`: more than 5% of the rows were rejected. The report and rejects are written anyway, as they are after any failed step (`outcome: failed`).
  - `load_customers` or `load_financial_accounts`: the facade kept failing (is the CRM up?).

  If `ALERT_WEBHOOK_URL` is set in `pipeline/.env`, a failed run also posts a short message to it.
- **Rerunning a date:** fix the files, then use "Clear" on the run in the UI, or run `docker exec crm-pipeline-airflow-1 airflow dags test daily_extract YYYY-MM-DD`. Reruns are safe: unchanged rows are written as nothing.
- **Source codes:** if the source uses its own codes for province, product type or status, map them to ours in `pipeline/config/code-mapping.json`.
- Records missing from an extract are never closed or deleted.

## Trying the API (Postman)

`facade/postman/` holds a Postman collection of every facade endpoint, from `facade/openapi.yaml`, with a test on each request, and an environment for the local stack. Import both, set `webformKey`, `etlKey` and `serviceKey` in the environment to those callers' keys from `FACADE_API_KEYS` (each key may call only its own endpoints), and run the collection top to bottom: it creates the customer `CIF-POSTMAN-0001` and its accounts, then a Lead, its replay, a refused Lead and three Cases. From the command line:

```bash
npx newman run facade/postman/finance-crm-api.postman_collection.json \
  -e facade/postman/local.postman_environment.json --env-var apiKey=<webform key>
```

For the VPS, copy the local environment to `facade/postman/vps.local.postman_environment.json` (gitignored) with `baseUrl` set to the facade's public address, and the three keys from Coolify (`SERVICE_HEX_32_FACADEWEBFORM`, `…FACADEETL`, `…FACADESERVICE`). Each run adds a Lead and three Cases marked "Postman test": run it only on generated data, and delete them afterwards.

## Settings and clean-up on apply

`make apply` also does five things the App itself cannot (spike S12):

- **The App's facade key:** the `crm` key of `FACADE_API_KEYS` is copied into a secret variable of the App (`scripts/lib/facade-key.mjs`), which only App code on the server can read. After changing that key, run `make up` and `make apply`.
- **Placeholder settings** (Phase 1a spec 4.1): Teams Loans, Cards and Service; two Routing rules; one Case routing rule; a Deadline policy per Lead source and per Case type; the working week (Monday to Friday, 08:00 to 17:30, Asia/Ho_Chi_Minh); Vietnam's 2027 holidays; the Checklist templates; the failed-attempt limit. They come from `scripts/lib/placeholder-settings.mjs` and are created **only in a settings object that has no records**, so a manager's edits are never overwritten. To restore one object's placeholders, delete all its records and run `make apply`.
- **Retired workflows:** Twenty's demo workflows ("Quick Lead", "Create company when adding a new person") and their runs are deleted (spec 5.8; `scripts/lib/retired.mjs`). Applying the App never deletes anything from the workspace, so anything the App drops later is added to that list.
- **Sort order:** where a view has two sorts, Twenty picks which leads by chance; apply checks them and, if one is the wrong way round, applies the App a second time to fix it (`scripts/lib/view-sorts.mjs`). A new view with two sorts goes on that list.
- **Name and logo:** the workspace is named FinCRM, on every apply, and gets `assets/brand/fincrm-mark.png` as its logo (`scripts/lib/branding.mjs`). A logo already there is kept: to replace it, remove it in Settings → General and run `make apply`.

## Backups

The VPS is backed up every night to a private R2 bucket by `scripts/backup.sh`; a monitor emails the owner when a run fails or does not happen. Set-up, what to do about an alert, and restoring are in `docs/deployment.md` section 13. `scripts/backup.sh check latest` proves that the newest backup restores, without touching any CRM.

## Lead routing

A new Opportunity in New with no owner, from the facade or created on screen, is routed within seconds by the App's `route-new-lead` logic function (Phase 1a spec 5.1). It runs in the worker, as the App.

- **A Lead stays unassigned:** look for a Task titled "Khách tiềm năng chưa được phân công: …" (Lead not routed) on it. If no rule matched, every Manager got it; if nobody in the Team was free, the Team lead did. Fix the rule or the memberships in Settings, then assign the Lead by hand: a Lead with that Task is not routed again.
- **Nothing happened at all:** routing failures are written to the worker's log (`docker compose logs worker | grep route-new-lead`). App code needs `LOGIC_FUNCTION_TYPE=LOCAL` and `SERVER_INTERNAL_URL` (spike S9).
- **A routing run that is lost** (Twenty restarted, or an API limit was hit) is caught up: `missed-first-contact`, every 5 minutes, routes any New Lead created in the last 24 hours, at least 2 minutes ago, that has no owner, no first-contact deadline, no failed attempt and no "not routed" Task. It takes up to 50 per run. `case-deadlines` does the same for open Cases with no Due at.
- **The App's own API limit** (`APPLICATION_API_RATE_LIMITING_*`) is 500 calls a minute by default, about 55 Leads; `compose/` and `deploy/` raise it to 30,000.
- **A burst can pass a member's limit by a few:** routing counts a member's open records, then assigns, and several runs at once can count the same number. On Dec 23, 2026, `make seed` (300 Leads and 100 Cases, 8 at a time) left members with up to 33 Leads of 30 and 22 Cases of 20. The next Lead or Case skips them.
- **A burst can exhaust memory:** the worker runs up to 20 App functions at once, each in its own process, and Twenty has no setting for it. On Dec 23, 2026, 80 Leads created in 2 seconds got the local server killed; 23 Leads were left without an owner, and the next scan routed all of them. Load many Leads or Cases slowly (one a second is safe), above all on the VPS.
- **Two Leads created at the same instant** can go to the same member, since each run reads the Team before the other writes. The turn evens out on the next Leads.

## New lead and Refer to sales

Staff enter a Lead with **New lead** (on the Opportunities lists) and refer a customer with **Refer to sales** (on a Person). Both send it to the facade as caller `crm`, which matches the Person as for a web form (Phase 1b spec 5.2, 5.4; ADR 0016).

- **Who gets it:** an officer's own Lead stays with them, even over their limit. A manager picks an owner or leaves it to the Routing rules. A referral is always routed, with source "Được giới thiệu" (Referral), the referrer and the reason on the Opportunity.
- **"Khách hàng đang có một cơ hội mở…"** (this customer has an open deal): nothing was created. The message names the owner. A deal is open until it is Funded, Declined or Lost.
- **"Chưa lưu được vì hệ thống đang bận"** (not saved, the system is busy): the facade did not answer, or the App has no key. Pressing save again never makes two Leads. Check `make check`, then `docker compose logs server | grep -i facade`; "The App has no facade key" means `make apply` has not run since the key was added.
- **"Biểu mẫu này đã được lưu một lần với nội dung khác"** (already saved with other content): the first save went through although it looked failed. Look for the Lead before entering it again.
- Twenty's own **+ New record** still creates an Opportunity without matching the Person. Use New lead.

## Lead import and the Import pool

A Manager or Admin imports a CSV file on **Nhóm → Nhập khách tiềm năng** (Team → Import leads; Phase 1b spec 5.3, ADR 0017): UTF-8, up to 5,000 rows, with a header. The page saves the rows; every 5 minutes the App's `send-lead-imports` function sends them to the facade one at a time, oldest import first, for up to 4 minutes a run. The VPS sends about 65 to 75 rows a minute, so 1,000 rows take 15 to 30 minutes.

- **Counts** on the page are saved every 20 rows. When the import is done, one Task gives the totals, and **Hàng bị loại** (Rejected rows) downloads the row numbers and reasons. The link is good for a minute; ask for it again if it has expired.
- **The rows themselves are deleted** as each batch of 500 is finished. Keep the file if the rejected rows are to be corrected and imported again.
- **Importing a file twice** creates nothing for customers whose Lead is still open: those rows count as matched.
- **An import that stays at "Đang chạy"** (Running): `docker compose logs worker | grep "Lead import"`. A run that died is taken over by the next one after 3 minutes, from its last saved place. If the facade is down, refuses the App's key or fails on three rows in a row, the run tries again for about 45 seconds, then the import waits for the next run; later imports wait behind it.
- **"Lỗi"** (Failed): the rows were never all saved, as when the page was closed too soon. Nothing was imported from it; import the file again.

Imported Leads wait in **Kho khách nhập** (Import pool), with no owner and no deadline. After each routing scan, `missed-first-contact` hands out the oldest in turn, to officers holding fewer open Leads than their limit less **Số chỗ giữ cho khách mới** (Places kept for new leads; Settings → Sales setting, 5 until the managers change it). The First-contact deadline starts then. If the pool does not shrink: no active Routing rule matches the Leads, or every officer of the Team is full, away, or has a limit no larger than the places kept.

## Missed first contact

Every 5 minutes the App's `missed-first-contact` function looks at open Leads (New, Contacted) past `firstContactDueAt` (Phase 1a spec 5.2):

- **First miss:** the Lead goes to the next member of its Team (as routing picks, skipping the current owner), with a new deadline; `reassignedOnce` is set and the Team lead gets "Đã chuyển người phụ trách: …" (Lead reassigned).
- **Second miss**, or a first miss nobody else can take: the Lead goes to the Team lead with "Quá hạn gọi lần đầu: …" (Lead not contacted in time), and its deadline is cleared, so it is not counted again. With no Team lead set, every Manager is told and the Lead stays where it is.
- Recording a first contact clears `firstContactDueAt`, which takes the Lead out of the scan.
- It reads the current state each time, so a run missed while Twenty restarted is caught up by the next one. To run it at once, as the e2e test does: Settings → Applications → Custom → Logic functions → missed-first-contact → Test, or `executeOneLogicFunction` on the metadata API as an admin.

## Contact attempts

Officers record each call as a Contact attempt on the Opportunity (Phase 1a spec 5.3). The App's `record-outcome` function applies its outcome within seconds:
- the attempt gets a title ("No answer · 4 Jan 2027, 09:30") and its agent (whoever recorded it)
- the Lead's first-contact deadline is cleared
- the stage, failed-attempt count and next action change as the spec's table says
- the callback Task is created
- the times for the reports are kept (below)

The failed-attempt limit is in Settings → Sales setting. If an attempt keeps no title, its outcome was not applied: see `docker compose logs worker | grep record-outcome`.

## Times for the reports

The App keeps, on each Opportunity, when it reached each stage, when it was first assigned and first called, how many working minutes that took and whether it was in time (Phase 1b spec 5.8). Staff can read these but not edit them. An attempt keeps whether the officer **reached** the Person. An admin who edits a stage directly leaves no time: use Move stage.

### The Sales report

**Team → Báo cáo bán hàng** (Sales report), for Managers and Admins; anyone else is told it is for managers. The filters apply to every table, and the figures are counted live each time.

- **Export CSV** prepares a link, then **Download** saves the table with the filters in force. The link lasts a minute: press Export CSV again after that.
- **The file opens in one column in Excel:** the files separate values with semicolons, which Excel expects with Vietnamese regional settings. With English ones, use Data → From Text/CSV and choose Semicolon.
- **A figure looks low for old months:** deals from before the times were kept (Dec 25, 2026 on the VPS) have no stage history. Only the stage they are at now counts.
- **"Không rõ"** (Unknown) under Officer activity: the call has no officer, or the Lead no owner. "Nhân viên đã rời" is someone whose user was removed.
- **It fails or is slow:** choose a shorter period. The report reads a month at a time and has 60 seconds; a year of the seeded data takes one or two seconds on the laptop.

### The Service report

**Team → Báo cáo chăm sóc khách hàng** works the same way: closed Cases within deadline by type and by officer, and open Cases by age. The open Cases are those open now, whatever the period.

**Team → Sổ khiếu nại** (Complaints register) is a list of every complaint. A Manager or Admin exports it, or any other list, from the ⋮ menu at the top right ("Xuất chế độ xem", export view). **That file holds whatever the list shows, customers' details included:** keep it as carefully as the CRM itself. Sales and Service are refused.

**Team → Chờ giấy tờ** (Waiting for documents) lists deals at Application whose Checklist is not complete, the longest there first.

**Manual script for C12: check 20 first-contact times by hand**, with the sales manager, once officers have worked real Leads for a few days.

1. As a manager, open **Opportunities**, add the columns **First assigned at**, **First contact at**, **First contact minutes**, **First contact result**, **Source** and **Reassigned once**, and filter on First contact at is not empty.
2. Pick 20 Leads: some In time and some Late; at least three called on another day than they were assigned, two assigned outside working hours or before a weekend or holiday, and two reassigned once.
3. For each, open its Contact attempts. The earliest **Attempted at** must be First contact at.
4. Count the working minutes from First assigned at to First contact at by hand, from Settings → Working calendars and Holidays. Nights, closed days and holidays count for nothing. It must match First contact minutes, give or take one.
5. Compare with the hours for its source in Settings → Deadline policies: no more than that is In time, more is Late. A Lead marked Reassigned once is always Late, and its minutes still count from the first assignment.
6. Write down any Lead that differs, with its link, in issue #70.

## Checklists

When a deal reaches Application (Phase 1a spec 5.6), the App's `create-checklist` function gives it one Checklist item per matching row of Settings → Checklist templates, within seconds: the rows for its product type that name no product, plus the rows naming its product name. The officer ticks **Received** on each document; `checklist-complete` sets the deal's **Checklist complete** when every required one is ticked, and clears it if one is unticked.

- A template change applies to the next deal that reaches Application, not to Checklists already made.
- A deal that leaves Application and comes back keeps its Checklist. To rebuild one, delete its items, move the deal out of Application and back.
- A deal at Application with no Checklist: its product type matches no template, or the function failed (`docker compose logs worker | grep create-checklist`).

## Case status

Staff cannot edit a Case's status, resolution, cause or closed at. They press **Đổi trạng thái** (Change status) on the Case (Phase 1b spec 5.5, ADR 0018), which offers only the moves allowed and leaves a note naming who made the change.

- **Waiting on customer** stops the clock. Taking the Case up again, or closing it, moves **Due at** later by the working time paused. A Case that was overdue stays overdue.
- **Closed** asks for a resolution and a cause, and records whether it was in time.
- **Reopen** asks for a reason. The Case gets its full time again from now, and goes to someone else if its owner is marked unavailable in every Team they are in. The old closing is kept in the note.
- **"Phiếu vừa được người khác đổi trạng thái"** (someone else has just changed it): reload the Case.
- A Case put in Waiting on customer before this button existed has no recorded pause, so its deadline does not move when it is taken up again.
- An admin can still write the fields directly, but that skips the clock and the note. Use the button.

## Funded deals

A deal is won when its loan or card arrives in the Daily Extract (Phase 1b spec 5.7, ADR 0020). Every 5 minutes `funded-scan` looks at deals at Application, In assessment or Approved, and at accounts of the same Person and product opened on or after the day the deal was created.

- **One deal and one account:** the deal moves to Funded, with the account in its **Financial Account** field and a note.
- **More than one of either:** a manager gets one Task, "Chọn tài khoản cho cơ hội: …" (Choose the account for a deal). It goes to the lead of the deal's Team if they hold the Manager role, otherwise to every Manager. Open the right deal, press **Chuyển giai đoạn** (Move stage), choose **Đã giải ngân** (Funded) and pick the account.
- **A deal that should be Funded but is not:** the account was opened before the deal was entered, is of another product, or belongs to another Person record. A manager can fund it by hand for the first; correct the deal for the others.
- **Funded by mistake:** move the deal back with Move stage. It keeps its account, so the scan leaves it alone. A manager can then choose that account on the right deal.
- Sales officers are not offered Funded.

Failures: `docker compose logs worker | grep funded-scan`. A run with a lot to do stops after 3 minutes and the next one carries on.

## Work orders and lost cards

Work a Case needs from the Back office or Card operations Team is a **Work order** (Yêu cầu nghiệp vụ; Phase 1b spec 5.6, ADR 0019). An agent presses **Tạo yêu cầu nghiệp vụ** (Raise work order) on the Case. The Case waits on the back office, with its deadline running, and cannot be closed until every Work order is finished. Whoever does the work presses **Cập nhật yêu cầu** (Update work order) on it. When the last one is finished the Case returns to its owner with a Task.

- **A card marked Lost or Stolen**, on the Case or by `POST /v1/cases`, raises one urgent Work order within a minute, due in an hour by day or night. **The CRM does not block the card.** The Case shows "Chưa xác nhận đã khoá thẻ" (Card not confirmed as blocked) until that Work order is Done.
- **Who gets it** is in **Settings → Service setting**: a Team for each kind of work, and the hours. Members and limits are in Team memberships, as for Cases. With nobody free, an urgent one goes to the Team lead; any other waits unowned and the lead gets a Task. **The two Teams need members and a lead:** without them the Tasks go to every Manager.
- **Marked by mistake:** set the Card request reason to Other and cancel the urgent Work order. If the card on that Case is lost after all, marking it again brings the warning back but raises no second urgent one: raise a **Khoá thẻ** (Block card) Work order by hand, or open a new Case.
- Every 5 minutes `work-order-scan` tells Team leads about overdue ones and repairs what a lost run left behind. Failures: `docker compose logs worker | grep -E "work-order|urgent-card"`.

## Case queue and deadlines

Every new Case gets a deadline, **Due at**, within seconds (Phase 1a spec 5.7): its type's Deadline policy, in working hours from **Opened at**. A Case nobody owns is then routed: the first active Case routing rule for its type names the Team, and the member who has waited longest gets it, skipping anyone unavailable or at their open-Case limit. If none can take it, it stays in Unassigned cases and the Team lead gets "Phiếu chưa được phân công: …" (Case not routed).

Every 5 minutes the App's `case-deadlines` function checks open Cases:
- At the policy's **Warn at (%)** of the time, the owner gets "Phiếu sắp đến hạn: …" (Case due soon) and **Warned** is set.
- At **Due at**, **Overdue** is set and the Team lead gets "Phiếu quá hạn: …" (Case overdue). The Case stays with its owner. Managers see these in **Overdue cases**.
- The warning time is that percentage of the working time from Opened at (or, for a reopened Case, Clock restarted at) to Due at, pauses left out. Due at, Warned and Overdue are set only by the App: staff cannot edit them.
- A closed Case, or one waiting on the customer, gets nothing.

A change to a Deadline policy applies to the next Case; Cases already open keep their Due at. To run the check at once: Settings → Applications → Custom → Logic functions → case-deadlines → Test. Failures: `docker compose logs worker | grep -E "route-new-case|case-deadlines"`.

## Bulk reassign

Moving many Leads (or Cases) to another owner is Twenty's own bulk edit (Phase 1a spec 5.5, SA-24; spike S11): nothing is built for it. Anyone who may change the owner of one record may change it on many. The stage stays locked: the panel does not offer it.

**Manual script for B3: fifty Leads moved to another owner in one action.** Sign in as a Team lead (Manager), for example `lead.sales@crm.test` from `compose/staff-passwords.json`.
1. Open **Pipeline list**. Narrow it to the Leads to move: **Add filter** → Owner (the officer giving them up), or Stage is New or Contacted. The view's count shows at least 50.
2. Tick the box in the table's header row. The top bar reads "50 selected"; with more than 50 rows, tick rows one by one instead.
3. Click **Update** in the top bar. The **Update records** panel opens.
4. In **Owner**, pick the new owner. Leave every other field empty: a value typed in **Note** replaces the note on every selected record. A reason for the move goes in a Note on the record, one at a time, if needed.
5. Click **Apply**, then **Update records** in "Update 50 records".
6. Check: filter the view by Owner = the new owner. All 50 show.

Cases work the same way from **Unassigned cases** or **My cases**; B3 covers Leads only.

Last run: 22 Dec 2026, on the local stack (Twenty v2.65), as `lead.sales`. 50 practice Leads owned by `loans1` moved to `loans2` in one action; all 50 were written within half a second. The practice Leads were deleted afterwards.

## Screens

The colour code, record pages and menu follow `docs/design/phase-1a-ui.md`; its section 9 lists where Twenty made the result differ. `make apply` puts them in place and `facade/test/e2e/screens.test.ts` checks them. New users get the light theme, Vietnamese and Vietnamese date, time and number formats when they join (`new-user-defaults` function) and may switch.

**Languages (ADR 0015).** Staff who joined before keep their language: each picks **Vietnamese** in **Settings → Experience**, then reloads. After adding or changing a label in `twenty-app/`, update the catalogs and fill in the new empty entries of `twenty-app/locales/vi-VN.json`; `make test` fails while one is empty:

```sh
cd twenty-app && TWENTY_CUSTOM_APP_ID=00000000-0000-4000-8000-000000000000 corepack yarn twenty app translations extract
```

Select options are worded in Vietnamese in the source (`src/logic/labels.ts`, the objects, and the stages in `scripts/lib/standard-settings.mjs`). A new option needs an id in `src/objects/option-ids.ts`.

The scripts below name the screens in English; sign in with an English account, or see the catalog for the Vietnamese name.

**Manual script for B8: the record pages.** Run `make seed` first. Passwords are in `compose/staff-passwords.json`.
1. Sign in as `lead.service@crm.test` (Manager). Open **People** and a Person with products, Opportunities and Cases.
2. **Overview** is on the left: identity, and Review if the Person needs it (open one from **People to review** to see it). **Products** lists the loans and cards with **Last updated**. Click a cell: it cannot be edited.
3. **Deals** lists open stages first. **Cases** lists open Cases first, with **Due at** and **Overdue**. **Activity** shows the timeline, Tasks and Notes. Contact attempts are on the Opportunity, not here (design, section 9).
4. From **Deals**, open an Opportunity. **Work** shows the next step, the Contact attempts (newest first) and, from Application on, the Checklist. **Products** shows the same loans and cards as the Person page, read-only.
5. Open a Case. **Work** shows the deadline, then the Case and its description. **Close** shows resolution, cause, closed at, closed in time and times reopened. **Change status** is in the top bar.
6. Compare the tag colours with section 2.3 of the design.

**Manual script for B9: the views and the settings.** Run `make seed` first; what each view shows after it is in the table under Test data.
1. Sign in as `loans1@crm.test` (Sales). The CRM opens on **My call list**. There is no Service folder. Open each view in **Sales**: each shows only what its name says.
2. Sign in as `service1@crm.test` (Service). The CRM opens on **My cases**. Open **Unassigned cases**, then **My tasks**.
3. Sign in as `lead.sales@crm.test` (Manager). Open each view in **Team**, **Records** and **Settings**. **Leads past first contact** is normally empty (design, section 9).
4. In **Settings → Deadline policies**, change the working hours for Enquiry. Create a Case of type Enquiry: its **Due at** follows the new hours.
5. In **Settings → Routing rules**, change the Team of the Loan rule. Create a Lead for a Loan with no owner: a member of the new Team gets it.
6. Put both settings back.

## Test data

`make seed` fills the stack with generated Vietnamese test data (spec section 6), loaded through the front doors, except the past records in step 3. Run it after `make setup`; it starts Airflow itself.

0. It creates the staff (Phase 1a spec 7): 4 sales officers (`loans1`, `loans2`, `cards1`, `cards2`), 3 service agents (`service1` to `service3`), 2 for Back office and 2 for Card operations (`backoffice1`, `backoffice2`, `cardops1`, `cardops2`) and 2 Team leads (`lead.sales`, `lead.service`), all `@crm.test`, with their roles, names and Team memberships. Their passwords are written to `compose/staff-passwords.json` (gitignored, mode 600), so a walk-through can sign in as any of them. An existing user is left alone; if the file is lost, reset that user's password in Twenty.
1. It writes a Daily Extract of 1,000 customer rows and 1,410 Financial Account rows to `pipeline/data/landing/YYYYMMDD/`, runs the `daily_extract` DAG for that date and prints the pipeline's report.
2. It posts 300 Leads (web form key) and 100 Cases (service key) to the facade and prints their counts and matches.
3. It adds about three months of worked records for the reports (`scripts/seed/history.mjs`): 400 deals at every stage with about 800 Contact attempts, about 200 closed Cases and about 50 finished Work orders. They go straight into Twenty with the Admin key, since no front door takes a record from last month. To add only these to a stack already seeded: `node scripts/seed/load-history.mjs`.

It exits non-zero if a Lead or Case fails, a Lead gets an unexpected match, or the pipeline's report differs from what was generated (the run did not succeed, a customer row was rejected, or the rejected Financial Account rows are not exactly the 10 bad ones, by account number).

What a clean load prints:

| | Expected |
| --- | --- |
| People | 1,000 created by the pipeline; the Leads add 280 more (275 new, 5 ambiguous), so the CRM ends with 1,280 |
| Financial Accounts | 1,400 loaded (about 140 past due), 10 rejected: 4 `PERSON_NOT_RESOLVED`, 3 negative balances and 3 impossible due dates (`VALIDATION_FAILED`), listed in `rejects.csv` |
| Leads | 300 HTTP 201: 20 `existing` (a customer's phone), 5 `ambiguous`, 275 `new` |
| Cases | 100 HTTP 201 |

- **Repeatable:** a fixed random seed (`SEED`, default 2026) gives the same data on every machine for a given business date. A second run for the same date reports every row unchanged and every Lead and Case as a replay (HTTP 200). The past records keep the dates of their first load, whatever day the seed runs again: only missing ones are created.
- **The business date:** yesterday in Vietnam by default, so a run on another day uses a new date; `SEED_BUSINESS_DATE=YYYY-MM-DD make seed` picks one. The customers, Leads and Cases do not depend on it, but the Financial Accounts' due and payment dates are counted from it: a new date leaves People unchanged and reports most Financial Accounts as updated, as a real next-day extract would.
- **A new Lead that matched `existing`** is accepted only when it was retried in the same run, or its answer is a replay, and no other Lead has its Person: an earlier attempt created that Person before failing. On a first try it fails the seed; if an earlier `make seed` was cut off, run it again and it replays.
- **The Financial Accounts counts on a first run** can show some rows as unchanged instead of created: a batch that timed out was written in part, and its retry found those rows already there. Created plus unchanged is still 1,400.

What the saved views show after a seed on a fresh stack. New Leads and Cases are routed as they arrive, until each member reaches their limit (30 Leads, 20 Cases); the rest stay unassigned. The numbers are those limits worked out, and they move once first-contact deadlines pass. The past records add deals at later stages and closed Cases.

| View | After a seed |
| --- | --- |
| Unassigned leads | about 180 Leads (stage New, no owner) |
| Team pipeline: Loans, Cards | about 164 and 136 new Opportunities in the New column, and the past deals across the others |
| Unassigned cases | about 40 Cases (Open, no owner) |
| People to review | the 5 People from ambiguous Leads |
| My leads, My cases | up to 30 Leads for each sales officer, up to 20 Cases for each service agent |
| Missing data | empty: every past deal has its product and amount |
| Cases without a Person | empty: the facade always links a Person |

- **It fails with "The facade was unavailable"** or the pipeline step `load_customers` fails: check `/health` on the facade. After a `make reset && make up && make bootstrap`, run `make apply` before seeding.

## Troubleshooting

- **`make up` times out:** run `make logs`. The server runs database migrations on first start; give it the full 10 minutes before suspecting a problem.
- **`make bootstrap` failed part-way:** it cannot resume, because the admin user already exists. Run `make reset`, then `make up && make bootstrap`.
- **`compose/workspace.env exists but its API key does not work`:** the stack was reset or the key was revoked. Delete the file and run `make bootstrap` again (after a `make reset`).
- **`/health` on the facade says "no Twenty API key yet":** run `make apply`.
- **Port 3000 in use:** change `TWENTY_PORT` and `SERVER_URL` in `compose/.env`. `make check` and `make bootstrap` read both from there.
- **The worker has no healthcheck** (none exists in Twenty's image). `make up` only confirms it is running; check `make logs` if background jobs seem stuck.
- **A record page is empty after its layout was deleted and applied again:** Twenty still remembers the deleted widgets, so the first `make apply` creates only the tabs. Run `make apply` once more.
