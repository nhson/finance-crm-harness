# Phase 1a UI design

Dec 19, 2026 · Slice 1 of [the Phase 1a plan](../plans/phase-1a-implementation-plan.md) · Issue #38 · Status: **built** in slice 9 (#46); section 9 lists where Twenty v2.65 made the result differ

What staff see in Twenty after Phase 1a: the colour code, the record pages, the views and the menu, labels, empty states and icons. Everything here is something Twenty v2.65 lets the App configure (ADR 0014): tag colours on select options, record page tabs and widgets, saved views, menu items and folders, the workspace name, logo and default theme. Slices 2 to 9 build it; slice 9 checks the result against this document (acceptance row B8).

Made with the ui-ux-pro-max skill. Its generic design-system advice (a dark theme, custom fonts and hex colours) does not apply, because Twenty fixes the theme and the font. Two of its rules shape this document:

- **Colour never carries meaning alone.** Every coloured tag also shows its label, and each view's name says what it holds, so a colour-blind user loses nothing.
- **An empty view says why it is empty and what to do next** (section 5).

## 1. Principles

1. **The colour of a tag says how a record is doing, not what kind it is.** Six state colours (below) are kept for state and used for nothing else. Kinds (product type, case type, source, cause) take colours from a separate set.
2. **One screen per job.** Each role's menu opens on the list they work from first, and each record page opens on the tab used most.
3. **The page shows what to do next before history.** Deadlines, the next action and missing data come before details and the timeline.
4. **Twenty's own look stays.** Light theme, Twenty's font and buttons. The workspace is named FinCRM, with the mark in `assets/brand/` as its logo.

## 2. The colour code

Twenty offers 25 tag colours. Sixteen are used; the other nine stay unused so that a colour seen anywhere already means something.

### 2.1 State colours (reserved)

| Colour | Means | Never used for |
| --- | --- | --- |
| **blue** | New: not yet touched by anyone | kinds |
| **sky** | Being worked by us | kinds |
| **yellow** | Waiting on someone else: the customer, a credit decision, a back office | kinds |
| **jade** | Decided in our favour, not yet finished | kinds |
| **green** | Done and successful | kinds |
| **red** | Ended badly, or overdue: lost, declined, written off, overdue | kinds |
| **orange** | Needs attention now: a failed attempt, a warning, missing data | kinds |
| **gray** | Closed, inactive, or no meaning (Other, No action needed) | none |


### 2.2 Kind colours

`purple`, `pink`, `turquoise`, `plum`, `brown`, `gold`, `lime`, `bronze`. A kind colour can repeat in different fields, since the field's name says what it is, but not twice in one field.

Unused, so they don't blur with a state colour: `ruby`, `crimson`, `tomato` (red), `amber` (orange), `grass`, `mint` (green), `cyan`, `iris`, `violet` (blue).

### 2.3 Every select field

Changes from today's colours are in **bold**.

**Opportunity stage** (`scripts/lib/standard-settings.mjs`)

| Stage | Colour | Why |
| --- | --- | --- |
| New | blue | new |
| Contacted | sky | being worked |
| Qualified | sky (**was turquoise**) | being worked |
| Application | sky (**was purple**) | being worked: documents being collected |
| In assessment | **yellow** (was orange) | waiting on the credit decision |
| Approved | **jade** (was yellow) | decided in our favour, not yet funded |
| Declined | red | ended badly |
| Funded | green | done |
| Lost | **red** (was gray) | ended badly |

On a board, the column order and the label tell the working stages apart; colour says only "in our hands" (sky) against "waiting" (yellow).

**Opportunity productType:** Loan **purple** (was blue), Card **pink** (was purple). Both were state-like or clashing; product is a kind.

**Opportunity source:** Web form turquoise, Hotline lime, Referral gold, Partner brown, Walk-in bronze (Twenty currently shows them all in its default colour).

**Opportunity lostReason:** all **gray**: the record is already red through its stage; the reason is detail.

**Contact attempt outcome** (new)

| Outcome | Colour |
| --- | --- |
| No answer | orange (a failed attempt) |
| Wrong number | orange (a failed attempt) |
| Call back | yellow (waiting on the customer's time) |
| Not interested | red (ends the Lead) |
| Qualified | green |

**Case status:** Open blue, In progress **sky** (was orange), Waiting on customer yellow, Waiting on back office yellow, Closed gray. **Case cardRequestReason:** Lost and Stolen red, Other gray.

**Work order status:** Open blue, In progress sky, Done green, Cancelled gray. **Type:** System change plum, Block card pink.

**Case caseType:** Enquiry turquoise, Request lime, Card request pink, Complaint **brown** (was orange), Dispute **plum** (was red), Hardship **gold** (was pink). Complaint and Dispute used state colours; their urgency shows through their deadline, not their colour.

**Case resolution:** Answered green, Fixed green, Referred to back office **yellow** (was blue), No action needed gray.

**Case cause:** Customer question turquoise, Process error **brown** (was orange), System error **plum** (was red), Staff behaviour purple, Other gray.

**Financial Account productType:** Loan purple, Card pink (same as Opportunity). **status:** Active **sky** (was green: an open account is being serviced, not finished), Closed gray, Written off red.

**Settings objects:** Team kind: Sales purple, Service turquoise, Back office plum, Card operations pink. Deadline policy "applies to": Lead source turquoise, Case type brown.

### 2.4 Flags

Twenty shows booleans as checkboxes, which take no colour. Flags are made visible by **views named after them** and by **icons**:

| Flag | Shown by |
| --- | --- |
| Case `overdue` | the "Overdue cases" view (IconAlarm); "Overdue" as the first column in Cases tables |
| Case `warned` | a column in "My cases" next to "Due at" |
| Opportunity past `firstContactDueAt` | the "Leads past first contact" view (IconClockExclamation) |
| Person `needsReview` | the existing "People to review" view |
| Task `createdByWorkflow` | a column "From workflow" in My tasks (IconRobot) |

## 3. Record pages

Twenty's record page has a fixed header (name, owner, key fields), then tabs. Each tab lists its widgets top to bottom. "Fields" means a FIELDS widget showing those fields in that order; a relation shows as a table of the related records.

### 3.1 Person (CS-12 to 14)

| Tab | Widgets, in order | Fields and notes |
| --- | --- | --- |
| **Overview** (opens first) | Fields: Identity | name, phone, email, date of birth, national ID, province, external ID |
| | Fields: Review | needs review, review note (shown only when needs review is set, if Twenty allows; otherwise always, last) |
| | Fields: Open work | counts if Twenty shows them; otherwise skipped, as the next tabs show the work |
| **Products** | Financial Accounts table, read-only | product type, product name, status, limit or principal, balance, next due date, days past due, last payment, **last updated**, sorted by status then next due date |
| **Deals** | Opportunities table | name, stage, product type, amount, owner, next action at; open stages first, then by created date, newest first |
| **Cases** | Cases table | subject, type, status, due at, **overdue**, owner; open first, then by opened at, newest first |
| **Activity** | Timeline; Tasks; Notes | Contact attempts reach the timeline through their Opportunity; newest first |

### 3.2 Opportunity (SA-48)

| Tab | Widgets, in order | Fields and notes |
| --- | --- | --- |
| **Work** (opens first) | Fields: Next step | stage, next action at, first contact due at, failed attempts, owner |
| | Contact attempts table | attempted at, outcome, callback at, note, agent; newest first |
| | Checklist table | received, document, required; by position. Shown from Application on |
| **Deal** | Fields: Deal | product type, product name, amount, source, lost reason, note, checklist complete, reassigned once, referred by, referral reason, financial account (once Funded) |
| | Fields: Customer | person, person match |
| **Products** | The Person's Financial Accounts, read-only | as on the Person page. If Twenty cannot show a related record's relation, this tab shows the Person field and a note "Open the person to see their products"; slice 9 records which |
| **Activity** | Timeline; Tasks; Notes; Files | |

The buttons **Record outcome** and **Move stage** are pinned in the record's command menu (slice 5, slice 6), in that order.

### 3.3 Case (CS-32, CS-34)

| Tab | Widgets, in order | Fields and notes |
| --- | --- | --- |
| **Work** (opens first) | Fields: Card not confirmed as blocked | card request reason; shown only while a lost or stolen card is not confirmed as blocked (ADR 0019) |
| | Fields: Deadline | status, due at, paused at, overdue, warned, owner |
| | Fields: Case | subject, type, opened at, person, financial account, card request reason |
| | Work orders table | title, status, due at, overdue, owner, result; still open first. Raised with **Raise work order**, pinned on the Case |
| | Description (rich text) | |
| **Close** | Fields | resolution, cause, closed at, closed in time, times reopened: set by **Change status**, pinned on the Case (ADR 0018) |
| **Activity** | Timeline; Tasks; Notes; Files | |

## 4. Views and the menu

Twenty's menu is the same list for every user. Each person sees only the items whose object their role can read, so a Sales user never sees Cases items and a Service user never sees Opportunity items. Items are grouped in **folders by job**, ordered by daily use. Slice 9 checks the hiding; if Twenty shows an item to a role that cannot open it, the folder names keep each role's items together.

### 4.1 Menu

| Position | Folder or item | Icon | View | Who works it |
| --- | --- | --- | --- | --- |
| 1 | **Sales** (folder) | IconCoin | | Sales, Manager |
| 1.1 | My call list | IconPhoneCall | open Leads I own, by next action at (empty last), then oldest first | Sales |
| 1.2 | My pipeline: Loans | IconLayoutKanban | Loans board, owner = me | Sales |
| 1.3 | My pipeline: Cards | IconLayoutKanban | Cards board, owner = me | Sales |
| 1.4 | My leads | IconUserCheck | existing | Sales |
| 1.5 | Pipeline list | IconList | all Opportunities, filterable by owner, product and stage | Sales, Manager |
| 2 | **Service** (folder) | IconLifebuoy | | Service, Manager |
| 2.1 | My cases | IconInbox | existing, gains due at and warned | Service |
| 2.2 | Unassigned cases | IconInboxOff | existing | Service, Manager |
| 2.3 | Work orders | IconTool | Work orders still to finish, soonest deadline first | Service (Back office, Card operations), Manager |
| 3 | **Team** (folder) | IconUsersGroup | | Manager |
| 3.1 | Leads past first contact | IconClockExclamation | open Leads past first contact due at | Manager |
| 3.2 | Overdue cases | IconAlarm | open Cases with overdue set | Manager |
| 3.3 | Team pipeline: Loans | IconLayoutKanban | Loans board, all owners (today's "Loans board") | Manager |
| 3.4 | Team pipeline: Cards | IconLayoutKanban | Cards board, all owners (today's "Cards board") | Manager |
| 3.5 | Unassigned leads | IconUserQuestion | existing | Manager |
| 3.6 | Missing data | IconAlertTriangle | existing | Manager |
| 3.7 | Import pool | IconInbox | imported Leads waiting for an officer, longest first (Phase 1b spec 5.3) | Manager |
| 3.8 | Import leads | IconFileImport | the import page; others are told it is for managers | Manager |
| 3.9 | Waiting for documents | IconFileTime | deals at Application with an incomplete Checklist, longest first (Phase 1b spec 5.8) | Manager |
| 3.10 | Sales report | IconChartBar | the Sales report page; others are told it is for managers | Manager |
| 3.11 | Service report | IconChartDots | the Service report page; others are told it is for managers (Phase 1b spec 5.8) | Manager |
| 3.12 | Complaints register | IconMessageReport | every complaint, newest first: cause, owner, opened, closed, outcome | Manager |
| 4 | My tasks | IconCheckbox | Twenty's own, with "From workflow" | everyone |
| 5 | **Records** (folder) | IconDatabase | | as the role allows |
| 5.1 | People to review | IconUserExclamation | existing | Sales, Service |
| 5.2 | Cases without a Person | IconUserOff | existing | Service |
| 6 | **Settings** (folder) | IconSettings | one view per settings object, in this order | Manager (read for staff) |
| 6.1 to 6.10 | Teams, Team memberships, Routing rules, Case routing, Deadline policies, Working calendar, Holidays, Checklist templates, Sales setting, Service setting | IconUsers, IconUserPlus, IconRoute, IconRoute2, IconHourglass, IconCalendarTime, IconBeach, IconListCheck, IconAdjustments | | Manager |

Twenty's own object links (People, Opportunities, Companies and so on) stay below the folders, as Twenty places them.

### 4.2 Boards

Pipeline boards group by stage, in pipeline order, with Twenty's column count and the **sum of amount** in each column header. Cards show name, person, amount, next action at, owner (team boards only).

### 4.3 Tables

The first column is always the record's name. The column that the view is about comes second (for example "Due at" in Overdue cases, "First contact due at" in Leads past first contact). At most eight columns, so a table fits a laptop screen without scrolling sideways.

## 5. Labels and empty states

- **Names are plain and short**, in sentence case: "My call list", not "My Call List" or "Calls (Mine)". Field labels say what the value is ("First contact due at", "Failed attempts"), not how it is stored.
- **Buttons are verbs:** "Record outcome", "Move stage".
- **Messages say what to do.** A refused Move stage names the field: "Add the amount before moving to Qualified." Workflow Tasks start with what happened and say what to do: "Lead not contacted in time: call Nguyen Van A or reassign it."

Twenty shows its own empty state for an empty view. Since it cannot be changed, each view's **description** (shown under the view's name where Twenty shows it) says what an empty list means:

| View | Description |
| --- | --- |
| My call list | Your open leads, next call first. Empty: no leads waiting for you. |
| Leads past first contact | Leads nobody called in time. Empty: every lead was called on time. |
| Overdue cases | Cases past their deadline. Empty: every case is on time. |
| Unassigned leads / cases | Work no one owns: assign it or check the routing rules. Empty: everything has an owner. |
| Missing data | Deals missing what their stage needs. Empty: nothing missing. |

## 6. Icons

Twenty uses Tabler icons. One icon means one thing: IconPhoneCall is the call list and Contact attempts, IconAlarm is overdue, IconClockExclamation is a missed first contact, IconLayoutKanban is a board, IconRoute is routing, IconRobot marks what a workflow did.

| Object | Icon |
| --- | --- |
| Contact attempt | IconPhoneCall |
| Checklist item | IconListCheck |
| Team | IconUsers |
| Team membership | IconUserPlus |
| Routing rule | IconRoute |
| Case routing | IconRoute2 |
| Deadline policy | IconHourglass |
| Working calendar | IconCalendarTime |
| Holiday | IconBeach |
| Checklist template | IconListDetails |
| Sales setting | IconAdjustments |

## 7. Workspace

- **Name:** FinCRM.
- **Logo:** `assets/brand/fincrm-mark.png` (the square mark; Twenty shows the logo small and square).
- **Theme:** light by default for new users; users may still switch.

## 8. What the owner approves

- [ ] The colour code (section 2), including the changed colours: Lost from gray to red, and the stage colours from a rainbow to state colours
- [ ] The page layouts (section 3)
- [ ] The menu and its order (section 4)
- [ ] The labels and empty-state texts (section 5)

## 9. As built (slice 9, Dec 22, 2026)

Checked in the browser as Sales, Service and Manager. What differs from the sections above, and why:

| Design | As built | Why |
| --- | --- | --- |
| Menu: Sales first, then Service (4.1) | **Service first**, then Sales | Twenty opens on the first view a user may read. Service staff can read Opportunities, so with Sales first they landed on an empty call list. This way Service opens on My cases and Sales, who cannot read Cases, on My call list. A Manager opens on My cases |
| Each role sees only its own folders (4.1) | Sales sees no Service folder and no Cases items. Service also sees the **Sales** and **Team** folders | Twenty hides an item only when the role cannot read its object, and Service reads Opportunities. Menu rules per role come in a later Twenty version |
| Tabs side by side (3) | On Person and Case the first tab stays pinned on the left, with the others beside it. On Opportunity, Work takes the full width | Twenty pins the first tab by default. The pinned column is too narrow for the notes and callback times of Contact attempts |
| Products columns (3.1) | Account number first; "last updated" is eighth, then limit and last payment | A row needs its name (4.3). A laptop screen shows eight columns, and B8 asks for "last updated" |
| The Person's Products on the Opportunity, or a note if Twenty cannot (3.2) | the table itself | Twenty can show it, through the Person |
| Contact attempts: attempted at first; Checklist: received first (3.2) | Contact attempts: name, outcome, attempted at. Checklist: document, received | Twenty puts a record's name first (4.3); the outcome is what the next caller looks for |
| Contact attempts on the Person's Activity tab (3.1) | On the Opportunity only, reached from the Deals tab (accepted by the owner) | A Person has no Contact attempts of its own, and Twenty's timeline does not show a related record's |
| Fields: Open work (3.1) | left out | Twenty has no count widget for a record page |
| Checklist shown from Application on (3.2) | also on a Lost Opportunity | It may have been lost after its documents came in |
| Person match has no colours (2.3) | New person turquoise, Existing person lime, Needs review orange | 2.3 left the field out; the colours follow 2.1 and 2.2 |
| View descriptions for empty lists (5) | not possible | A view has no description. Each view's name says what it holds |
| Checklist templates icon: IconListCheck (4.1) | IconListDetails | Sections 4.1 and 6 disagreed; IconListCheck is the Checklist item's |
| Light theme by default (7) | the App's `new-user-defaults` function sets it when a user joins | Twenty gives every new user "System" and has no setting for it. Users who joined earlier keep theirs |

**Leads past first contact is normally empty.** The missed-first-contact job (spec 5.2) gives each such Lead to someone else, or clears its deadline, within 5 minutes. A Lead that stays in this view means that job is not running.
