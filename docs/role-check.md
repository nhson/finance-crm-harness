# Role check (acceptance A5)

What each role may do with each kind of record, one row per cell of the role table in `docs/specs/mvp-spec.md` section 3, and the settings objects of `docs/specs/phase-1a-spec.md` section 3. "yes" means the action succeeds; "no" means Twenty refuses it.

**How it runs:** `make e2e` runs this check (`facade/test/e2e/roles.test.ts`). It reads the tables below, so this page and the test cannot disagree.
1. It creates one test user per role through the workspace invite link, and gives each its role.
2. It signs in as each user and tries every action in every row through Twenty's API, the same API the screens use.
3. It removes the test users afterwards.

**The actions:**
- **Read:** list the records.
- **Create:** add one.
- **Update:** change a field. For a Financial Account, that field is the outstanding balance.
- **Delete:** delete one (soft delete).

**The roles:**
- **Admin** is Twenty's own built-in role.
- **Manager, Sales and Service** are declared in the Twenty App.
- **Member** is the role a new user gets on joining. `make apply` makes it read-only until an admin assigns a real role.
- **Integration** is the facade's API key, never a user. The facade's own end-to-end tests cover it.

**Supporting records** are not in the spec's role table, but the daily work needs them:
- **Note and Task:** Manager, Sales and Service can read, create and update them. The note and task links on a record and attachments follow the same rule. Only Admin deletes.
- **Company:** read only, since an Opportunity may name one.
- **Workspace members:** read only, to pick an owner. The check confirms that no role but Admin can change another member's details.
- **Anything else:** closed to these roles, including objects added later, until a role names it.

**Settings objects** (Phase 1a spec 4.1: Team, Team membership, Routing rule, Case routing, Deadline policy, Working calendar, Holiday, Checklist template, Sales setting; and Service setting, Phase 1b spec 4.1): Manager reads, creates and updates them; Sales and Service read them. The Integration key cannot read them, checked by the same test file.

**Contact attempts and Checklist items** (Phase 1a spec 4.2): Sales and Manager read, create and update them; Service reads them. An Opportunity's `checklistComplete` is read-only for Sales and Manager: the App sets it from the items, checked by `facade/test/e2e/checklists.test.ts`.

**New lead and Refer to sales** (Phase 1b spec 5.2, 5.4): Sales, Manager and Admin may enter a Lead, and only Manager and Admin may choose its owner. Any staff role may refer a customer. Member may do neither. An Opportunity's `referredBy` and `referralReason` are read-only for Sales and Manager. Checked by `facade/test/e2e/enter-lead.test.ts`.

**Case deadlines** (Phase 1a spec 5.7): a Case's `dueAt`, `warned` and `overdue` are read-only for Service and Manager; the App sets them. Checked by `facade/test/e2e/case-queue.test.ts`.

**The status lock** (Phase 1b spec 5.5, acceptance C7): a Case's `status`, `resolution`, `cause`, `closedAt` and the fields its clock keeps are read-only for Service and Manager, who change the status only with the Change status button. Checked by `facade/test/e2e/case-status.test.ts`.

**Work orders** (Phase 1b spec 5.6, ADR 0019): `status`, `result`, `urgent`, `dueAt`, `overdue` and `finishedAt` are read-only for Service and Manager, who change the status with the Update work order button. A Case's `cardNotBlocked` is the App's too. Checked by `facade/test/e2e/work-orders.test.ts`.

**Funded** (Phase 1b spec 5.7, acceptance C10): only a Manager or Admin can choose Funded in Move stage, and must pick the account; the route refuses anyone else. An Opportunity's `financialAccount` and `fundingReviewAsked` are read-only for Sales and Manager. Checked by `facade/test/e2e/funded.test.ts`.

**Times and flags for the reports** (Phase 1b spec 4.2, 5.8): an Opportunity's stage times, `lostFromStage`, `firstAssignedAt` and first-contact fields, and a Contact attempt's `reached`, are read-only for Sales and Manager: the App writes them. Checked by `facade/test/e2e/contact-attempts.test.ts`.

**Sales report and Service report** (Phase 1b spec 5.8, acceptance C13): only a Manager or Admin gets the figures or a link to a CSV file; the routes refuse anyone else, and never send a customer's name or phone. The file route itself is open and checks the link's signature, which lasts a minute. Checked by `facade/test/e2e/sales-report.test.ts` and `service-report.test.ts`.

**The stage lock** (Phase 1a spec 5.4, acceptance B10): an Opportunity's `stage` is read-only for Sales and Manager, who move it only with the Move stage button. `facade/test/e2e/move-stage.test.ts` checks that a Sales user's own write of `stage` is refused while other fields stay editable, and the button's checks.

## Records

<!-- role-check:records -->
| Role | Object | Read | Create | Update | Delete |
| --- | --- | --- | --- | --- | --- |
| Admin | Person | yes | yes | yes | yes |
| Admin | Opportunity | yes | yes | yes | yes |
| Admin | Financial Account | yes | yes | yes | yes |
| Admin | Case | yes | yes | yes | yes |
| Admin | Note | yes | yes | yes | yes |
| Admin | Task | yes | yes | yes | yes |
| Admin | Company | yes | yes | yes | yes |
| Admin | Team | yes | yes | yes | yes |
| Admin | Team membership | yes | yes | yes | yes |
| Admin | Routing rule | yes | yes | yes | yes |
| Admin | Case routing | yes | yes | yes | yes |
| Admin | Deadline policy | yes | yes | yes | yes |
| Admin | Working calendar | yes | yes | yes | yes |
| Admin | Holiday | yes | yes | yes | yes |
| Admin | Checklist template | yes | yes | yes | yes |
| Admin | Sales setting | yes | yes | yes | yes |
| Admin | Service setting | yes | yes | yes | yes |
| Admin | Contact attempt | yes | yes | yes | yes |
| Admin | Checklist item | yes | yes | yes | yes |
| Admin | Work order | yes | yes | yes | yes |
| Admin | Lead import | yes | yes | yes | yes |
| Admin | Lead import batch | yes | yes | yes | yes |
| Manager | Person | yes | yes | yes | no |
| Manager | Opportunity | yes | yes | yes | no |
| Manager | Financial Account | yes | no | no | no |
| Manager | Case | yes | yes | yes | no |
| Manager | Note | yes | yes | yes | no |
| Manager | Task | yes | yes | yes | no |
| Manager | Company | yes | no | no | no |
| Manager | Team | yes | yes | yes | no |
| Manager | Team membership | yes | yes | yes | no |
| Manager | Routing rule | yes | yes | yes | no |
| Manager | Case routing | yes | yes | yes | no |
| Manager | Deadline policy | yes | yes | yes | no |
| Manager | Working calendar | yes | yes | yes | no |
| Manager | Holiday | yes | yes | yes | no |
| Manager | Checklist template | yes | yes | yes | no |
| Manager | Sales setting | yes | yes | yes | no |
| Manager | Service setting | yes | yes | yes | no |
| Manager | Contact attempt | yes | yes | yes | no |
| Manager | Checklist item | yes | yes | yes | no |
| Manager | Work order | yes | yes | yes | no |
| Manager | Lead import | yes | no | no | no |
| Manager | Lead import batch | no | no | no | no |
| Sales | Person | yes | yes | yes | no |
| Sales | Opportunity | yes | yes | yes | no |
| Sales | Financial Account | yes | no | no | no |
| Sales | Case | no | no | no | no |
| Sales | Note | yes | yes | yes | no |
| Sales | Task | yes | yes | yes | no |
| Sales | Company | yes | no | no | no |
| Sales | Team | yes | no | no | no |
| Sales | Team membership | yes | no | no | no |
| Sales | Routing rule | yes | no | no | no |
| Sales | Case routing | yes | no | no | no |
| Sales | Deadline policy | yes | no | no | no |
| Sales | Working calendar | yes | no | no | no |
| Sales | Holiday | yes | no | no | no |
| Sales | Checklist template | yes | no | no | no |
| Sales | Sales setting | yes | no | no | no |
| Sales | Service setting | yes | no | no | no |
| Sales | Contact attempt | yes | yes | yes | no |
| Sales | Checklist item | yes | yes | yes | no |
| Sales | Work order | no | no | no | no |
| Sales | Lead import | no | no | no | no |
| Sales | Lead import batch | no | no | no | no |
| Service | Person | yes | yes | yes | no |
| Service | Opportunity | yes | no | no | no |
| Service | Financial Account | yes | no | no | no |
| Service | Case | yes | yes | yes | no |
| Service | Note | yes | yes | yes | no |
| Service | Task | yes | yes | yes | no |
| Service | Company | yes | no | no | no |
| Service | Team | yes | no | no | no |
| Service | Team membership | yes | no | no | no |
| Service | Routing rule | yes | no | no | no |
| Service | Case routing | yes | no | no | no |
| Service | Deadline policy | yes | no | no | no |
| Service | Working calendar | yes | no | no | no |
| Service | Holiday | yes | no | no | no |
| Service | Checklist template | yes | no | no | no |
| Service | Sales setting | yes | no | no | no |
| Service | Service setting | yes | no | no | no |
| Service | Contact attempt | yes | no | no | no |
| Service | Checklist item | yes | no | no | no |
| Service | Work order | yes | yes | yes | no |
| Service | Lead import | no | no | no | no |
| Service | Lead import batch | no | no | no | no |
| Member | Person | yes | no | no | no |
| Member | Opportunity | yes | no | no | no |
| Member | Financial Account | yes | no | no | no |
| Member | Case | yes | no | no | no |
| Member | Note | yes | no | no | no |
| Member | Task | yes | no | no | no |
| Member | Company | yes | no | no | no |
| Member | Team | yes | no | no | no |
| Member | Team membership | yes | no | no | no |
| Member | Routing rule | yes | no | no | no |
| Member | Case routing | yes | no | no | no |
| Member | Deadline policy | yes | no | no | no |
| Member | Working calendar | yes | no | no | no |
| Member | Holiday | yes | no | no | no |
| Member | Checklist template | yes | no | no | no |
| Member | Sales setting | yes | no | no | no |
| Member | Service setting | yes | no | no | no |
| Member | Contact attempt | yes | no | no | no |
| Member | Checklist item | yes | no | no | no |
| Member | Work order | yes | no | no | no |
| Member | Lead import | yes | no | no | no |
| Member | Lead import batch | yes | no | no | no |

## Move stage on screen (acceptance B5)

Run once after each deploy that touches the App, signed in as a Sales user (for example loans1@crm.test) with an Opportunity of theirs in Contacted that has no amount:

1. Open the Opportunity. **Move stage** is pinned at the top right.
2. On a board, drag its card to Qualified. Twenty refuses and the card goes back.
3. Click the stage on the record page. It is read-only.
4. Press Move stage and choose Qualified. The form asks for the amount, and for the product type if empty; Move stage stays greyed out until both are filled.
5. Fill them and press Move stage. The panel closes with "… moved to Qualified", the stage shows Qualified, and the timeline has a Note "Stage: Contacted → Qualified" naming you.
6. Press Move stage again and choose Lost. The form asks why; pick a reason and move it.

Write the date and the result under Recorded runs.

## Settings

Changing a workspace setting (here, its display name).

<!-- role-check:settings -->
| Role | Change settings |
| --- | --- |
| Admin | yes |
| Manager | no |
| Sales | no |
| Service | no |
| Member | no |

## Other members

Changing another workspace member's details (here, their locale): only Admin.

<!-- role-check:members -->
| Role | Change another member |
| --- | --- |
| Admin | yes |
| Manager | no |
| Sales | no |
| Service | no |
| Member | no |

## CSV export

Twenty's own export of a list, tried on People (Phase 1b spec 3, spike S22). A manager can export any list they can read, customers' details included.

<!-- role-check:export -->
| Role | Export a list to CSV |
| --- | --- |
| Admin | yes |
| Manager | yes |
| Sales | no |
| Service | no |
| Member | no |

## Recorded runs

| Date | Stack | Result |
| --- | --- | --- |
| 2026-12-04 | Fresh stack (`make e2e-fresh`), Twenty 2.65.0 | All as expected: 140 record actions (5 roles × 7 objects × 4 actions), 5 settings changes, 5 changes to another member. Every refusal carried Twenty's permission code and left the record as it was |
