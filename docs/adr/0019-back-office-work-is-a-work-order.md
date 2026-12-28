# Back-office work is its own record, a Work order

When a Case needs a change in the lending or card system, the agent raises a **Work order** on it: a custom object with its own Team, owner, status and deadline. The Case keeps its owner throughout. Finishing the last open Work order puts the Case back in progress and gives its owner a Task.

## Considered Options

- **A Twenty Task.** Rejected: Tasks carry our notices (ADR 0013), and have no Team, routing or deadline in working hours.
- **Reassigning the Case.** Rejected: the customer's agent would change, and nobody would answer for the whole matter.

## Consequences

- Two new Teams, Back office and Card operations, whose members hold the Service role.
- A Case with an open Work order cannot be closed.
- A lost or stolen card raises an urgent Work order by itself, on a clock that counts nights and weekends. The CRM cannot block a card, and the screen says so.
