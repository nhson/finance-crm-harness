# Managers' settings are records they edit, not configuration

Everything the sales and service managers must be able to change without a release (SA-20, CS-31) is held as records of small custom objects in Twenty: Team (with members, limits and a lead), Routing rule, Case routing, Deadline policy, Working calendar, Holiday and Checklist template. Managers edit them like any list; the workflows (ADR 0010) read them when they run, so a change takes effect on the next record. Every starting value is a placeholder, listed in the phase spec with who confirms it.

## Considered Options

- **Managers edit the workflows themselves.** Rejected: the workflow editor can break routing for everyone, and its changes are not reviewed.
- **Values in the App's code or environment.** Rejected: every change would need a release, which SA-20 forbids.

## Consequences

- The settings objects are part of the data model and the role check: Manager can edit them, Sales and Service can read the ones they need, Integration cannot touch them.
- A bad setting (a rule pointing at an empty Team) must fail safe: the record stays unassigned and the Team lead or manager gets a Task.
