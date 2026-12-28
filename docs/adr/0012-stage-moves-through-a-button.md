# Opportunity stage moves go through a button, with the field locked

To enforce "Qualified needs a product and an amount" (SA-42) and "Lost needs a reason" (SA-43) on screen without the paid plan (ADR 0004, ADR 0006), the Opportunity's `stage` field is made read-only for the Sales and Manager roles, which the free edition enforces, and stages are moved with a **Move stage** workflow button that checks the rules, asks for missing values in a form, and then moves the stage. This depends on spike S10 showing that a workflow run can write a field the user cannot.

## Considered Options

- **Flag after the fact:** allow any move, and a workflow flags the record and tells the manager. The fallback if S10 fails.
- **Revert after the fact.** Rejected: a value changing back behind the user's back is confusing, and the bad value is saved for a moment anyway.
- **"Missing data" views only** (the MVP). Not enough: SA-42 and SA-43 say the move is refused.

## Consequences

- Dragging a card between kanban columns no longer works for staff; the boards are for seeing the pipeline, the button for changing it.
- The facade's own stage rules for outside writes are unchanged.
- The same pattern can later serve Case closing (CS-38); this phase keeps the "Cases missing close data" view for that. (Done in Phase 1b, ADR 0018; the view is retired.)
