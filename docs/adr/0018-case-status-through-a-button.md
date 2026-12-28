# Case status changes go through a button, and the clock pauses only for the customer

A Case may not close without a resolution and a cause (CS-38), and its deadline pauses while it waits on the customer (CS-33). Both depend on catching every change of status, so `status`, `resolution`, `cause` and `closedAt` become read-only for staff and change through a **Change status** button, the pattern of ADR 0012. The clock pauses only in "waiting on customer". It keeps running while the back office has the Case, because the customer is waiting on us.

## Considered Options

- **Watch for status changes after the fact.** Rejected: a Case could close without a cause, and be corrected behind the agent's back.
- **Pause for the back office too.** Rejected: it would hide our own delays from the report.

## Consequences

- Until there is an inbox, the agent restarts the clock by hand when the customer replies.
- Any service agent may reopen a Case with a reason. It gets a full new deadline, and reports judge its latest closing. Reopening on a customer's reply (CS-39) waits for the inbox.
