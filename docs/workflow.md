# How a phase is run

Every phase after the MVP follows these steps, in order. They are the steps the MVP followed (spec #1, slices #2 to #13), written down, with the gaps it showed closed. The long-term requirements (kept in the private repository) say **what** each phase must do; this page says **how** we get there.

## The steps

| # | Step | Output | Done when |
| --- | --- | --- | --- |
| 0 | **Review** | `docs/plans/<phase>-review.md`: what the last phase left open, the requirement IDs in play, options, decisions needed | The owner has chosen the scope |
| 1 | **Grill** | Decisions, recorded as ADRs in `docs/adr/` and terms in `GLOSSARY.md` | No open question blocks the spec; the rest are listed in the spec's open questions |
| 2 | **Spec** | `docs/specs/<phase>-spec.md` and a **parent issue** that holds it | The owner approves the spec |
| 3 | **Plan** | `docs/plans/<phase>-implementation-plan.md`; one **sub-issue per slice** | Every slice has acceptance criteria and a triage label |
| 4 | **Build** | One pull request per slice, merged | CI green, review fixed, slice criteria ticked |
| 5 | **Accept** | The spec's acceptance table run on a fresh stack and on the VPS; walk-through notes from real users | Every acceptance row ticked, or waived in writing |
| 6 | **Close** | Docs updated, a closing comment on the parent issue, leftovers carried to the next review | The parent issue is closed |

### 0. Review

Read the phase's tab in the requirements (kept in the private repository), the last phase's spec (open questions, "Out" table, acceptance rows), open issues, and the state of the deployment. Write down what is unfinished and what the business must supply ("Depends on" in the phase tab). End with options and a recommendation; the owner picks.

### 1. Grill

Settle every decision the spec needs, one question at a time (the `grilling` skill). Record each decision with lasting effect as an ADR (the `domain-modeling` skill): one short file, numbered, never rewritten; a reversed decision gets a new ADR that supersedes it. New domain words go into `GLOSSARY.md` before they appear in code.

### 2. Spec

One spec per phase, in the shape of `docs/specs/mvp-spec.md`:

- **Scope**: In, and Out with the requirement IDs each exclusion postpones.
- **Users and roles, data model, API changes** (the OpenAPI contract is written before the code), and **business rules** with their requirement IDs.
- **Acceptance criteria**: a numbered table (A1, A2, …), each row with how it is checked: an automated test, or a named manual script.
- **Open questions**, each with who answers it.

The parent issue is created with the spec's summary and the label `ready-for-agent` once approved; it is the phase's map. A GitHub **milestone** named after the phase groups the parent, its slices and their pull requests.

### 3. Plan

- **Step 0 is spikes**: short experiments that settle facts the spec relies on but hasn't proven (what Twenty can do, what an outside API returns). Results go into the plan, or a `spike-results` file.
- **Then thin vertical slices**: each ends with something that runs and a test that proves it, through every layer it touches. No "backend first, screens later" slices.
- Each slice becomes a **sub-issue** of the parent: what to build, acceptance criteria as checkboxes, the requirement IDs it covers, and its blockers (GitHub issue dependencies). Label: `ready-for-agent` when fully specified, `ready-for-human` when it needs a person (an outside account, a business answer, a walk-through), `needs-info` when blocked on an answer.

### 4. Build

For each slice, in plan order:

1. Branch `issue-<n>-<slug>` from `main`.
2. Test first (the `tdd` skill): unit tests for pure logic, end-to-end tests against the running stack.
3. Keep the docs in step in the same pull request: OpenAPI contract, runbook, spec, glossary, ADRs.
4. Run `make test` and the typechecks; `make e2e` (or `make e2e-fresh`) when behaviour changes.
5. Open a pull request with `Closes #<n>`. CI must pass.
6. Review on two axes, standards and spec (the `code-review` skill); fix the real findings in a follow-up commit on the same branch.
7. Merge. A merge to `main` deploys to the VPS once CI passes.

Who merges: the owner, or the agent when the owner has said so for that pull request.

### 5. Accept

- Run every acceptance row of the spec, on a stack started from nothing (`make e2e-fresh`, then the manual scripts), and check the deployment on the VPS.
- **Real users walk through their day** for any phase that changes what staff do, and their notes are written into the parent issue. This is not optional and not done by an agent.
- Tick each row in the parent issue. A row that cannot pass is either fixed, or **waived in a comment that says why and where it moves to**. An issue is never closed with unticked boxes and no comment (this happened to #13).

### 6. Close

- Update `README.md`, `docs/runbook.md`, `docs/deployment.md` and the architecture diagram for what changed.
- Update the spec's open questions with what was learned.
- Comment on the parent issue: what shipped, what was waived, what moves on; then close it and the milestone.
- Delete merged branches.
- Carry anything unfinished into the next phase's review.

## Rules that apply throughout

- **Environments.** Local (`make setup`) is for development and tests. The VPS is a demo and staging environment on **generated data only**, until SSO, masking and the audit log are in place (CM-05, CM-06, CM-09) and production is built (phase 5).
- **Traceability.** Every spec row, issue and pull request names the requirement IDs it covers. Requirement IDs never change.
- **Secrets.** Never in Git, issues, pull requests or chat. They live in Coolify, GitHub environment secrets, and the git-ignored env files.
- **The VPS is changed by its owner.** Agents prepare files and steps and check the result from outside; they sign in to the VPS or call Coolify's API only when asked.
- **Small pull requests.** One slice each; a fix found in review goes on the same branch, an unrelated fix gets its own issue.
