# Phase 1a implementation plan

Dec 18, 2026 · Builds [the Phase 1a spec](../specs/phase-1a-spec.md) · Parent issue #36 · Milestone "Phase 1a"

## Approach

Step 0 runs five spikes (S9 to S13) that settle what Twenty's workflows, code steps and App can do on our edition and our 2 GB server. Then eleven slices, in the spec's order (section 9), one pull request each. Every slice ends with something that runs and a test that proves it: unit tests for pure logic (working-hours arithmetic, rule matching, round-robin, outcome effects), end-to-end tests against the running stack for each workflow. Docs move in the same pull request as the code (`docs/role-check.md`, runbook, glossary, spec).

A slice that depends on a spike names the spike's fallback; if the spike fails, the slice builds the fallback and the spec's acceptance row is checked against it.

## Where the code goes

```
twenty-app/src/
├── objects/        team, team-membership, routing-rule, case-routing, deadline-policy,
│                   working-calendar, holiday, checklist-template, sales-setting,
│                   contact-attempt, checklist-item
├── fields/         the new Opportunity, Case and Task fields (spec 4.3)
├── logic/          pure modules with unit tests: working-hours.ts, routing.ts,
│                   outcomes.ts, stage-rules.ts, checklist.ts
├── functions/      App code steps (logic functions) that call logic/
├── workflows/      lead-routing, missed-first-contact, record-outcome, move-stage,
│                   checklist, case-routing, case-deadlines (if S12 allows; else apply.mjs)
├── views/, navigation/, roles/   extended as each slice needs
scripts/apply.mjs   demo-workflow clean-up; anything S12 shows the App cannot apply
scripts/seed/       staff users, Teams, memberships, placeholder settings
facade/test/e2e/    one test file per workflow slice; roles.test.ts extended
docs/design/phase-1a-ui.md   slice 1
```

## Step 0: Spikes (2 to 3 days)

One issue, #37. Each spike answers a yes/no question; the answers go into a new "Phase 1a" section of `docs/plans/spike-results.md`, with the effect on each slice's issue.

| # | Question | If no | Slices affected |
| --- | --- | --- | --- |
| S9 | With `LOGIC_FUNCTION_TYPE=LOCAL` on a 2 GB memory limit: does the stack stay inside it while a code step runs; is App code isolated enough; does a 5-minute cron workflow fire reliably over an hour? | No code steps: deadlines in calendar hours (the gap recorded); or the owner resizes the VPS | 3, 4, 8 |
| S10 | Can a workflow move `stage` when the running user's `stage` field is read-only? | `stage` stays editable; the stage-change workflow writes `stageFlag` and tasks the Team lead | 6 |
| S11 | Does Twenty's bulk edit change the owner of 50 selected records in one action? | Build the Reassign button | 10 |
| S12 | Do workflows, page layouts and Tasks defined in the App apply with `make apply`, and re-apply with no change? | `apply.mjs` creates what fails through the metadata API | 2 to 9 |
| S13 | Does Twenty's round-robin pick skip members who are full or unavailable? | A code step picks the member (`logic/routing.ts`) | 3, 8 |

S9 also measures the memory the worker needs with workflows running, which becomes B13's limit.

## The slices

Each becomes a sub-issue of #36 with the label shown. "Blocked by" becomes a GitHub issue dependency.

### 1. The UI design document (1 to 2 days) · `ready-for-agent` · #38

`docs/design/phase-1a-ui.md`, made with the ui-ux-pro-max skill, within Twenty's palette (ADR 0014): the colour code, page layouts for Person, Opportunity and Case (the Person tabs of spec 6), the views and menu per role in order of daily use, labels, empty states, icons.

- [ ] One meaning per colour, listed for stages, outcomes, case types, statuses and flags, using only Twenty's tag colours
- [ ] Each page layout lists its tabs, widgets in order and field groups; the Person page has Overview, Products, Deals, Cases, Activity
- [ ] Every view in spec 6 is placed in a role's menu
- [ ] The owner approves the document

Covers: ADR 0014, CS-12 to 14, SA-48 (design). Blocked by: nothing. Slices 6 and 9 follow it.

### 2. Settings objects, seed staff and settings, demo-workflow clean-up (2 to 3 days) · `ready-for-agent` · #39

The nine settings objects of spec 4.1 with their permissions (section 3), a settings view per object for Managers, the seed's staff users and placeholder settings (spec 7), and the clean-up of spec 5.8.

- [ ] Every object and field in 4.1 exists after `make apply`; a second `make apply` changes nothing
- [ ] Manager reads, creates and updates each settings object; Sales and Service read; Integration has no access, checked in `roles.test.ts` and `docs/role-check.md`
- [ ] `make seed` creates 4 sales officers, 3 service agents and 2 Team leads (`…@crm.test`), their Teams and memberships, and every placeholder value; passwords go to a gitignored file
- [ ] Twenty's two demo workflows and their runs are gone after bootstrap, and after `make apply` on an existing workspace

Covers: CM-12, SA-20 (settings), spec 5.8 and 7. Blocked by: spikes (S12).

### 3. Lead routing (3 to 4 days) · `ready-for-agent` · #40

Spec 5.1. The working-hours calculator is built here, test-first, since routing sets the first deadline.

- [ ] `working-hours.ts` is unit-tested first: adding working hours across nights, weekends, Holidays, a closed day, a deadline starting outside hours, the time zone
- [ ] A Lead created in New with no owner gets the first matching active rule's Team, the next available member under their limit, `firstContactDueAt` and `nextActionAt`
- [ ] No matching rule: unassigned, an Escalation Task to every Manager; nobody free: unassigned, a Task to the Team lead; Tasks carry `createdByWorkflow`
- [ ] A Lead created with an owner is not routed; a rule changed on screen applies to the next Lead
- [ ] e2e: ten Leads spread in turn, a full member and an unavailable member skipped (B1)

Covers: SA-20, SA-21; B1. Blocked by: 2, spikes (S9, S13).

### 4. First-contact deadlines and escalation (2 days) · `ready-for-agent` · #41

Spec 5.2: the scheduled workflow over open Leads past `firstContactDueAt`.

- [ ] First miss: reassigned to the next member of the same Team, new deadline, `reassignedOnce` set, Team lead tasked
- [ ] Second miss: assigned to the Team lead with a Task; no further reassignment
- [ ] A Lead with a Contact attempt is never reassigned (tested once slice 5 lands; until then, a cleared `firstContactDueAt` stands in)
- [ ] e2e with a 1-working-minute test policy (B2)

Covers: SA-22, SA-23; B2. Blocked by: 3.

### 5. Contact attempts, the Call list and callbacks (3 days) · `ready-for-agent` · #42

Spec 4.2 (Contact attempt), 5.3: the Record outcome button and the My call list view.

- [ ] Contact attempt object with its permissions (Sales and Manager create and update, Service reads)
- [ ] `outcomes.ts` unit-tested: each outcome's effect, the failed-attempt limit
- [ ] Record outcome asks one question, and the callback time only for Call back; it creates the attempt and clears `firstContactDueAt`
- [ ] Each outcome has the effect in the spec 5.3 table; the limit closes the Lead as Lost, Unreachable; Qualified hands over to Move stage (wired in slice 6)
- [ ] My call list sorts by `nextActionAt` (empty last), then oldest first; a callback Lead returns to the top at its time
- [ ] e2e of every outcome and the limit (B4)

Covers: SA-30, SA-32 (by hand), SA-33, SA-34; B4. Blocked by: 3.

### 6. Move stage and the pipeline views (3 days) · `ready-for-agent` · #43

Spec 5.4 and the pipeline views of spec 6, following the design document.

- [ ] `stage-rules.ts` unit-tested: Qualified to Funded need productType and amount; Lost needs lostReason
- [ ] Move stage asks for the target, asks for missing values in its form, refuses with a message if still missing
- [ ] `stage` is read-only for Sales and Manager, and dragging a card is refused (or, if S10 failed: `stageFlag` written and the Team lead tasked, shown in "Missing data")
- [ ] My pipeline and Team pipeline boards for Loans and Cards with column count and total amount; the Pipeline list filterable by owner, product and stage
- [ ] e2e of the button's checks; `docs/role-check.md` gains the stage lock (B5 in part, B10)
- [ ] A manual script for B5's on-screen checks in `docs/role-check.md` or the runbook

Covers: SA-40 to 43; B5. Blocked by: 1, 5, spikes (S10).

### 7. Checklists (1 to 2 days) · `ready-for-agent` · #44

Spec 4.2 (Checklist item), 5.6.

- [ ] Checklist item object with its permissions
- [ ] Reaching Application creates one item per matching template row (productType, and productName when the row names one)
- [ ] Ticking the last required item sets `checklistComplete`; unticking clears it
- [ ] e2e: two products give two different Checklists (B6)

Covers: SA-44; B6. Blocked by: 6.

### 8. The Case queue, deadlines and escalation (3 days) · `ready-for-agent` · #45

Spec 5.7.

- [ ] A Case created with no owner is routed in turn within its Team; `dueAt` from the type's policy in working hours from `openedAt`
- [ ] No rule or nobody free: unassigned, the Team lead tasked
- [ ] The scheduled workflow warns the owner at the warn-at percentage (`warned`), and at `dueAt` sets `overdue` and tasks the Team lead; a closed Case gets nothing more
- [ ] The Overdue cases view for Managers
- [ ] e2e with a test policy (B7)

Covers: CS-32 (resolution), CS-34, CS-35 (in part); B7. Blocked by: 3 (routing and working hours).

### 9. Page layouts, colour code, menu and logo (2 to 3 days) · `ready-for-agent` · #46

Spec 6, following the approved design document.

- [x] Person, Opportunity and Case pages laid out as the design says; the Person page shows Products (read-only, with last updated), Deals, Cases (overdue marked) and Activity
- [x] The Opportunity page shows the Person's Products, its Contact attempts and its Checklist
- [x] Select options coloured by the colour code; the menu per role in the design's order; the remaining views of spec 6 (Leads past first contact, My tasks)
- [x] The workspace is named FinCRM, uses the mark in `assets/brand/` as its logo, and defaults new users to the light theme
- [x] Manual script for B8 and B9 in the runbook
- [x] Owner's decision (Dec 22, 2026): Contact attempts show on the Opportunity only, and B8 is reworded (design, section 9)

Covers: CS-12 to 14, SA-48, CM-10 (filters, in part), ADR 0014; B8, B9. Blocked by: 1, 5, 7, 8.

### 10. Bulk reassign (0.5 to 2 days) · `ready-for-agent` · #47

Spec 5.5.

- [ ] If S11 passed: the runbook's manual script moves 50 Leads in one action with Twenty's bulk edit; nothing is built
- [ ] If S11 failed: a Reassign button on Leads and Cases sets the new owner and a note on every selected record, with an e2e test
- [ ] B3's manual script is written and run

Covers: SA-24, CS-35 (in part); B3. Blocked by: spikes (S11), 2.

### 11. Facade keys limited to their endpoints (1 day) · `ready-for-agent` · #25

Issue #25, MVP gap G7. This slice closes #25 rather than opening a new issue; #25 becomes a sub-issue of #36.

- [ ] Each caller key is mapped to the routes it may call, in config
- [ ] A key calling another route gets 403 `FORBIDDEN` and nothing is written
- [ ] The OpenAPI contract documents the 403; e2e test (B11)

Covers: #25; B11. Blocked by: nothing.

### Week-1 walk-through · `ready-for-human` · #48

Spec B14, first half. One person from sales and one from service walk through their day on the MVP with seeded data, while slices 1 and 2 are built, and record what is missing in #36. Their notes feed slice 1. The second walk-through is part of Accept.

## Sequence and effort

```
spikes ──► 2 settings ──► 3 lead routing ──┬──► 4 first-contact deadlines
                     │                     ├──► 5 outcomes ──► 6 move stage ──► 7 checklists ──┐
                     │                     └──► 8 cases ────────────────────────────────────── ├──► 9 layouts
                     └──► 10 bulk reassign                                                     │
1 design document (alongside the spikes) ──► needed by 6 and 9 ─────────────────────────────── ┘
11 facade keys: any time · week-1 walk-through: alongside 1 and 2
```

About 24 to 30 working days for one developer. Slice 11 and slice 1 can run alongside the spikes; 4, 5 and 8 can run in parallel after 3.

## Acceptance rows to slices

| Row | Slice | Row | Slice |
| --- | --- | --- | --- |
| B1 | 3 | B8 | 9 |
| B2 | 3 (calendar), 4 | B9 | 2, 9 |
| B3 | 10 | B10 | 2, 5, 6, 7 |
| B4 | 5 | B11 | 11 |
| B5 | 6 | B12 | every slice keeps `make e2e-fresh` green |
| B6 | 7 | B13 | Accept, on the VPS (limit from S9) |
| B7 | 8 | B14 | week-1 walk-through, then Accept |

## Risks

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Workflows and code steps do not fit in 2 GB (S9) | No working-hours deadlines on the VPS, or a resize | S9 measures it first; calendar-hours fallback; the owner decides on a resize |
| Twenty's workflow engine misses a 5-minute run, or runs twice | Late or double escalations | Each scheduled step is idempotent: it acts only on records whose flag (`reassignedOnce`, `warned`, `overdue`) is not yet set |
| Workflows race on the same record (routing and an officer's first outcome) | A Lead reassigned just after contact | The deadline workflow re-reads `firstContactDueAt` before acting; e2e covers it |
| The App cannot declare workflows or page layouts (S12) | Setup partly outside the App | `apply.mjs` creates them through the metadata API, idempotently, as with the MVP's stage options |
| Twenty upgrade changes workflow definitions | Workflows break | Version pinned; `make e2e-fresh` is the upgrade test |
| Placeholder settings differ from the business's | Routing and deadlines wrong in the walk-through | Every value is a record a Manager changes on screen; the open questions in spec 10 ask for the real values |
