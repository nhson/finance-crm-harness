# Spike results (issue #2)

Dec 3, 2026 · Twenty **v2.65.0** self-hosted (free, no enterprise key), `twenty` CLI and `twenty-sdk` 2.65.0.

Every answer below was checked against a running stack, not just read from the docs. Where an answer differs from what the plan assumed, the last column says which GitHub issue changes.

## Summary

| # | Question | Answer | Effect |
| --- | --- | --- | --- |
| S1 | Can a Twenty App add fields to standard Person and Opportunity, and set the stage options? | **Fields: yes.** **Stage options: no from the App, yes through the metadata API**, with a constraint (see below) | #3 builds `make apply` with a metadata step after `twenty app apply`; #4 sets the stages. #4's "stages in that order" criterion means the **active** stages: Twenty's 4 standard stages remain, deactivated, after ours |
| S2 | Can an App declare saved views (filters, kanban)? | **Yes**, including kanban grouped by stage, select filters, and an "owner = me" filter | #5 and #11 build views in code; no manual runbook step |
| S3 | Field-level read-only, and a role limited to API keys? | **Yes, and enforced** on the free edition, but **only inside the workspace Custom application** | #3: the repo's App *is* the workspace Custom application (ADR 0007). #8 (Financial Account read-only) and #11 (human roles) rely on this too |
| S4 | Is `isUnique` enforced on custom text fields, with a recognisable error? | **Yes**, on both a standard-object extension field and a custom-object field | #4, #6, #8: rely on it as the spec says; duplicates are recognised only by the error text (known limit) |
| S5 | Batch upsert by a unique field? | **Yes** (GraphQL `createX(data:[…], upsert:true)` and REST `POST /rest/batch/x?upsert=true`), but **all or nothing** | #9: validate each record in the facade first; fall back to per-record calls when a batch call fails |
| S6 | Does Opportunity have a standard `owner` field? | **Yes** (a workspace-member relation) | none: use it |
| S8 (added) | Can validation rules enforce SA-42, SA-43 and CS-38 on screen? | **Not on our edition**: rules are accepted and stored but not enforced; enforcement needs the paid enterprise entitlement | ADR 0004 stands; ADR 0006's open question now covers validation rules too |
| S7 | Write throughput for a 500-record batch | 500 records, local stack, 8 in flight: **new 5.9 to 8.2 s** (two lookups and a create each), **unchanged 1.6 s** (two lookups), **updated 6.0 s** (two lookups and an update) | #9: well inside F0-30's 30 s, so the limit stays 500. The e2e test fails if a batch takes 30 s or more |

## Details

### Stack

- `make up` on a clean host: about **5 minutes** with image pulls, all services healthy. After a `make reset` with cached images, `make up` plus `make bootstrap` takes **about 60 seconds**.
- `make down` then `make up` keeps the data.
- `make bootstrap` creates the admin user, the "Finance CRM" workspace and an Admin API key through Twenty's own GraphQL auth API, with no browser. It writes them to `compose/workspace.env`, which is gitignored and mode 600. Running it again changes nothing.
- A new workspace comes with Twenty's **demo records** (5 People, plus Companies and Opportunities such as "Ivan Zhao" from Notion). → **#3:** the e2e harness clears them before each run. **#12:** clear them before seeding.
- `make bootstrap` creates an **Admin** API key only. → **#3:** create the Integration role's API key once that role exists.
- **Known limits of the stack:** the worker has no healthcheck in Twenty's image, so `make up`/`make check` only confirm it is running. A bootstrap that fails part-way cannot resume (the user already exists): run `make reset` and retry.

### S1: Extending standard objects; stage options

- `defineField({ objectUniversalIdentifier: STD.person… })` added a TEXT field (unique) to Person and a SELECT to Opportunity. Both applied and both work through REST.
- An App cannot redefine a standard field such as `opportunity.stage`. The metadata API (`updateOneField` on the stage field) can, with two catches:
  - **Twenty's own options cannot be removed**, only deactivated: NEW, SCREENING, MEETING, PROPOSAL, CUSTOMER. Our stages are NEW plus 8 added options, and the other four standard ones are set to inactive and moved to the end.
  - **The API still accepts a deactivated value** (writing `PROPOSAL` succeeded). The UI hides inactive options, and the facade must check stages itself. It doesn't move stages in the MVP anyway.
- `twenty app pull` does not export changes a workspace made to a standard field, so the stage setup must be a scripted step that `make apply` runs after `twenty app apply`.

### S2: Views

- `defineView` with `type: KANBAN` and `mainGroupByFieldMetadataUniversalIdentifier = stage`, plus a filter `spikeProductType IS ['LOAN']`, applied cleanly.
- The "My …" filter: `owner IS { isCurrentWorkspaceMemberSelected: true, selectedRecordIds: [] }` was accepted by the sync, but it has **not been checked in a browser yet**, so this part of S2 is partial. **#11 must confirm** it shows the signed-in user's records.
- A view needs a `defineNavigationMenuItem` to appear in the sidebar.

### S3: Roles and the workspace Custom application

- Only the **workspace Custom application** may declare roles that people or API keys can hold, field-level permissions (`uneditableFields`, `unreadableFields`) and row-level rules. Any other app's roles are limited to agents.
- Tested live with a second user holding a "Spike Sales" role:

  | Action | Result |
  | --- | --- |
  | Edit an editable Person field | allowed |
  | Edit a Person field marked uneditable | **403** `no permission to write field "spikeNationalId" on "person"` |
  | Edit a record of an object marked read-only | **403** `PERMISSION_DENIED` |
  | Read that record | allowed |
  | Delete a Person (role has no delete) | **403** |
- A role with `canBeAssignedToApiKeys: true, canBeAssignedToUsers: false` could be given to an API key, and that key could write. Giving a users-only role to an API key was refused with `ROLE_CANNOT_BE_ASSIGNED_TO_ENTITY`.
- Custom roles work without a licence because `CUSTOM_ROLES` is the only entitlement Twenty grants when billing is off (`ENTITLEMENT_KEYS_GRANTED_WITHOUT_BILLING`). Row-level rules (`RLS`) and validation rules (`VALIDATION_RULES`) are not granted.
- **The Custom application's `universalIdentifier` is different in every workspace**: `dd1e5a25…` before the reset, `8e2459f1…` after. Its default role ID (`b5b505e2-8834-457f-a301-f1f4694fe365`) was the same both times. The repo's application config must therefore take the ID at apply time (wired up in #3):
  - read it from `currentWorkspace { workspaceCustomApplication { universalIdentifier } }` on `/metadata`
  - pass it as an environment variable that `defineApplication` reads

  This was tested: a fresh workspace was fully rebuilt from code, and a second apply reported "No changes".
- **Never commit pulled workspace defaults** ("All People", "All Companies", the Member role and so on) into the repo's App. Their IDs belong to the old workspace, so applying them to a new one created duplicates. The App holds only our own entities.
- Pulled Twenty demo workflows fail the App's typecheck (implicit `any`). This is another reason to author the App from scratch rather than pulling it.

### S4: Unique fields

A duplicate value returns HTTP 400:

```
"A duplicate entry was detected: unique constraint person.IDX_UNIQUE_… was violated"
```

It's the same for custom objects. No stable error code was found, so the facade must recognise a duplicate by a 400 whose message contains "duplicate entry". This is a **known limit** (#4, #6, #8): keep the check in one place in the Twenty client, and cover it with an e2e test so a Twenty upgrade that changes the text fails loudly.

### S5: Batch upsert

- GraphQL `createSpikeAccounts(data:[…], upsert:true)` updated the existing `LN-1` and created `LN-2` in one call. REST `POST /rest/batch/spikeAccounts?upsert=true` behaves the same way.
- One invalid record (a balance of `"x"`) **failed the whole call, and nothing was written**.
- An upsert always writes. To report `unchanged` and leave `lastSyncedAt` alone, the facade must read the existing accounts first (one filtered query by accountNo), compare, and upsert only the ones that changed.

### S8: Validation rules

- `defineValidationRule` exists (expressions can compare with `previous.stage`, among other things), and the rule applied and was stored.
- An Opportunity that broke the rule was still **accepted** through the API. In v2.65.0, enforcement is checked by `isValidationRuleEnforcementEnabled`, which needs the `VALIDATION_RULES` entitlement (an enterprise plan) when billing is off.
- If the company buys Twenty's Organization plan, rules such as SA-42, SA-43 and CS-38 could move onto the screen. Rules written now would start working at that point.

## Other findings

- The Twenty CLI expects Node ≥ 24.5 and Yarn 4 through corepack (`corepack yarn install`). The App project pins `twenty-sdk`, `twenty-client-sdk` and `twenty-ui` to the server version.
- The CLI saves its login ("remote") in the user's home, not in the repo. `make apply` should log in non-interactively from `compose/workspace.env` (`twenty auth login --with-token --url … --name local --use --replace`).
- The CLI only picks up `export default define…()` with one entity per file. Named exports are silently ignored and the plan says "No changes".

## Phase 1a spikes (issue #37)

Dec 18, 2026 · Twenty v2.65.0 on the local stack, with a throwaway App section (`twenty-app/src/spike/`, since deleted) and a throwaway Sales user. Every answer was checked against the running stack. The browser checks (S10's button, S11) used a headless browser signed in as the Sales user.

### Summary

| # | Question | Answer | Effect |
| --- | --- | --- | --- |
| S9 | Memory, isolation and a reliable 5-minute cron with `LOGIC_FUNCTION_TYPE=LOCAL` | **Isolation: yes. Cron: yes. Memory: not settled for 2 GB.** Needs `SERVER_INTERNAL_URL` as well (below) | `compose/docker-compose.yml` turns both on locally. The VPS (`deploy/`) stays off until the owner decides (B13) |
| S10 | Can a workflow move `stage` when the user's field is read-only? | **No for a workflow. Yes for an App logic function behind a button** | Slice 6 builds Move stage as a command-menu button, a front component and a logic function. Not a no-code workflow |
| S11 | Does Twenty's bulk edit change the owner of 50 records in one action? | **Yes** | Slice 10 builds nothing for SA-24; it writes the manual script (B3) |
| S12 | Do App workflows, page layouts and so on apply cleanly, and again on re-apply? | **Yes for adding and changing. No for removing**: apply never deletes from the workspace Custom application | `apply.mjs` must delete what the App drops (below). Slices 2 to 9 |
| S13 | Does Twenty's round-robin pick skip members who are full or unavailable? | **No** | Slices 3 and 8 pick the member in a code step |

### S9: App code, cron and memory

- **Isolation.** With `LOGIC_FUNCTION_TYPE=LOCAL`, each run of App code (a logic function, a workflow code step) is a child Node process under Node's permission model. It reads only its own bundle and dependencies and writes only a temporary folder. Network access is only allowed if the server allows it. Its environment is stripped to `PATH`, `HOME`, `TZ` and the like, plus the App's own tokens, with no database URL or `APP_SECRET`. That is enough isolation for our own code. The default in production is `DISABLED`.
- **`SERVER_INTERNAL_URL` is required.** Cron and record-event triggers run in the **worker**. App code calls Twenty's API at `SERVER_URL` unless `SERVER_INTERNAL_URL` is set, and inside the worker `http://localhost:3000` is not the server. Every triggered run failed with `fetch failed` until `SERVER_INTERNAL_URL=http://server:3000` was set on both containers. A run started from the API worked even without it, because it runs in the server container. The VPS compose needs the same two settings when it turns App code on.
- **Errors are silent.** A failed triggered run is logged as a processed job with no error. Its console output reaches only `twenty app logs`, and it is retried only if retries remain. → Every function we ship declares `onJobFailure` and writes something a person can see (an Escalation Task, or a log line in the worker).
- **Cron reliability, over 2 h 47 min:**
  - A logic function on `* * * * *` ran 167 times, with no doubles and one gap. The gap, 05:41 to 05:43, was when the server was killed, and the missed run was not made up.
  - A no-code workflow on `*/5 * * * *` ran 33 times with no gaps.
  - Every run started within 18 s of its minute.
  - → Every scheduled job reads current state (for example, "past `firstContactDueAt` and not yet reassigned"), never "events since the last run", so a missed run is caught by the next.
- **Record events.** A logic function on Opportunity created ran 0.2 to 0.3 s after the record was written, with `event.properties.after` as the record. With no user on a cron run, `CoreApiClient({ runAs: 'application' })` acts as the App.
- **Memory.** Local and uncapped, the peaks during a burst of 50 new Opportunities, each firing the event function, were: server 952 MiB, worker 803 MiB, PostgreSQL 206 MiB, Redis 47 MiB, facade 63 MiB.
  - **Not settled for the VPS.** In that burst, and once a minute after the worker started, the **laptop's** Docker VM ran out of memory (it also runs two other Twenty stacks, n8n and Airflow). Its kernel killed our server and our worker once each. That lost the burst's 48 event runs and one cron run.
  - The VPS already runs the server and worker at about 1.8 GB with heaps capped at 1024 and 768 MB and 4 GB of swap (`docs/deployment.md`). App code adds a child process per run.
  - → B13 must be measured on the VPS. Until then, slices 3, 4 and 8 deploy there only after the owner has seen that measurement, and a resize stays the owner's decision (spec section 10).

### S10: Moving a locked `stage`

| Path, run by a Sales user whose `stage` is read-only | Result |
| --- | --- |
| Edit `stage` directly | refused: `no permission to write field "stage"` |
| Run a manual workflow (`runCoreWorkflowVersion`) without the `WORKFLOWS` permission flag | refused before it starts |
| The same with the `WORKFLOWS` flag | starts, but its `UPDATE_RECORD` step runs **as the user** and fails on the same field |
| A logic function behind an HTTP route (`POST /s/<path>`, auth required) that writes with `CoreApiClient({ runAs: 'application' })` | **moves the stage**, no flag needed. With the user's own client, the same write is refused |
| That route with no token | 403 |
| A pinned command-menu button on the Opportunity page: a headless front component that POSTs to the route with the renderer's `TWENTY_APP_ACCESS_TOKEN` | **moves the stage** (checked in the browser) |

- The `WORKFLOWS` flag both runs **and edits** workflows, so staff must not hold it (ADR 0010). Workflows that staff start by hand are out. Workflows that start on their own (cron, record events) need no flag.
- Twenty records a stage moved by the App as made by **"Custom"**, not the officer. → Slice 6's function writes who pressed the button and when, for example in a Note on the record.
- Twenty's bulk "Update records" panel does not offer a field that is read-only for the user, so the lock holds there too.

### S11: Bulk reassign

The Sales user selected 48 Opportunities in a table view, clicked **Update**, chose **Owner**, then **Apply**, and confirmed "Update 48 records". All 48 changed owner in one action. Notes for slice 10:
- The only free-text field in that panel is the Opportunity's own Note, and setting it overwrites each record's note. A reason for the reassignment needs another place, or none.
- Anyone who may edit the owner of one record may bulk-edit it.

### S12: Applying the App

- **Applied, and re-applied with "No changes":**
  - workflows (manual and cron), logic functions (cron, record event, HTTP route)
  - a front component and a pinned command-menu item
  - a tab with a rich-text widget and a FIELD widget on Twenty's standard Opportunity page
  - `uneditableFields` on a role
- **The FIELD widget's field goes under `fieldMetadataId`**, holding the field's universal identifier. The SDK's type calls it `fieldMetadataUniversalIdentifier`, which fails on the server.
- **Apply never deletes from the workspace Custom application.** Pruning is off by default for it, and `twenty app plan --prune` fails because it would delete Twenty's own Member role. Removing a workflow, a logic function, a front component, a command-menu item, a page tab, a field permission or a permission flag from the code left each one live, and apply reported "0 deleted". → `apply.mjs` gets a list of retired entities and deletes them through the APIs used for this clean-up:
  - workflows: `deleteCoreWorkflows` on `/graphql`, which needs a **signed-in admin**, since API keys are refused on workflow endpoints
  - `deleteOneLogicFunction`, `deleteFrontComponent`, `deleteCommandMenuItem`, `destroyPageLayoutWidget`, `destroyPageLayoutTab`
  - `upsertFieldPermissions` and `upsertPermissionFlags`, sent with the remaining set
- The same `deleteCoreWorkflows` call removes Twenty's two demo workflows (slice 2, spec 5.8). "Create company when adding a new person" had failed 1,213 times here.
- Workflows are not records in v2.65: they are read with `coreWorkflows`, `coreWorkflowVersionsByCoreWorkflowId` and so on, which the schema listing does not show.

### S13: Round-robin

`PICK_RECORD` with `ROUND_ROBIN` keeps one counter per step, in Redis, and picks `counter % n` over the ids it is given, sorted by id. It knows nothing of limits or availability. When the candidate list changes because someone is full or away, the turn jumps rather than passing to the next person. (`LOAD_BALANCED` picks whoever has the fewest related records, which ignores limits too.) → Slices 3 and 8 pick the member in a logic function: the available members under their limit, then the one assigned least recently. Team membership gets a `lastAssignedAt` field for that.

## Phase 1b spikes

Dec 24, 2026 · Twenty v2.65.0 on the local stack, with a throwaway App section (since deleted) and the seed's sales Team lead (Manager role) in a headless browser. The database was restored from a dump afterwards.

| # | Question | Answer | Effect |
| --- | --- | --- | --- |
| S14 | Can the App have a page that takes a file? | **Yes.** A standalone page in the menu holds a front component; `<input type="file">` gives it the real file. 5,001 lines (224 KB, Vietnamese text) were read in the browser | The import page is built in the App |
| S15 | Can App code call the facade? | **Yes**: `http://facade:8080/health` answered 200 from an App route, called by the page's button | Import and hand entry use the facade's Person matching (ADR 0016) |
| S16 | How fast can Leads be loaded, and does the server survive? | **300 Leads, one at a time, in 33 s (545 a minute)**; median 87 ms, 95th percentile 193 ms, no errors. Peaks: server 1,192 MiB, worker 1,133 MiB. Nothing was killed | Import one row at a time. The VPS caps the heaps at 1,024 and 768 MB, so its pace must be measured there |
| S17 | What happens to Leads nobody has room for? | **220 of the 300 were left unassigned, each with its own Escalation Task** | The Import pool (ADR 0017) |
| S18 | Can Twenty's charts serve as the reports? | **In part.** Bar charts by stage and by owner, and percentage tiles, work on a standalone page. The page offers **no date, source, team or owner selector** | Reports that need filters are built on our own page (ADR 0021) |
| S19 | Does a dump restore? | **Yes**: a 3.4 MB dump (0.6 s) restored in 1.6 s with the same record counts, and the stack ran on it | The restore steps below go into `docs/deployment.md` |
| S20 | Can a page of the App download a file? | **Yes, by a link to an App route.** A 5,000-row Vietnamese CSV was saved under its own file name. Links to a file made in the browser (`blob:` and `data:`) do nothing | Exports and the rejected rows are served by a route |
| S21 | Where does the App keep its facade key? | **In a secret application variable.** App code on the server reads it as an environment variable; the page's code does not get it; the admin sees it masked; Manager and Sales can neither read nor set it. It survives a second `make apply` | `make apply` sets it with the admin key (`updateOneApplicationVariable`) |
| S22 | Can CSV export be limited to managers? | **Yes.** With the "export CSV" permission on the Manager role, a manager's export of Opportunities succeeded and a sales officer's was refused by the server | One line in the Manager role. It lets managers export any list they can read |

Notes:

- **A menu item cannot open a dashboard**, only a standalone page. A standalone page holds the same charts.
- **The SDK's types are wrong for page widgets.** The builder wants `aggregateFieldMetadataUniversalIdentifier`, `primaryAxisGroupByFieldMetadataUniversalIdentifier` and `frontComponentUniversalIdentifier`, where the types say `…Id`.
- **An error thrown in a front component's event handler shows nothing**, on the page or in the console. Every handler catches and shows its own errors.
- **Restore:** restore into a new database and compare counts; stop the facade, worker and server; swap the database names; start the server; run `node dist/command/command cache:flush` in it; start the worker and the facade; run `make apply` and `make check`. A dump does not hold uploaded files (the `server-local-data` volume).

**Downloads (S20):** a link cannot carry the sign-in, so the route is open and checks a signature instead: a signed-in route gives the page a link signed with a secret of the App, valid for a minute. A wrong signature got 403. The link may be relative (`/s/…`).

**Clean-up after a spike:** `make apply` leaves behind what the source no longer has, and `twenty app plan --prune` fails because it would delete the Member role. Delete each piece through the metadata API (`destroyPageLayout`, `deleteFrontComponent`, `deleteOneLogicFunction`, `upsertPermissionFlags`). An application variable has no delete call; its row was deleted in the local database, followed by a cache flush.

**The import's pace on the VPS (S23, acceptance row C5; Dec 24, 2026):** 1,000 generated rows, all valid, sent through the page's route, took 31 minutes (22:25 to 22:55) and gave exactly 1,000 Leads and one Task. While sending, 65 to 75 rows a minute, against 545 on the local stack.
- The CRM's `/healthz` answered every check, at most 3.8 s. The facade's `/health`, which asks Twenty, answered 503 seven times: Twenty took over the facade's 5 seconds.
- Each such moment ended the run until the next 5-minute mark, which is most of the lost time. The run now waits 3, 10 and 30 seconds and tries again before it gives up. The pace with that change has not been measured on the VPS.
- No container restarted: confirmed by the owner, since it cannot be seen from outside.
