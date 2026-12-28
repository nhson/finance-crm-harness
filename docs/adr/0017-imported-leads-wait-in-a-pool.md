# Imported Leads wait in a pool until an officer has room

A file can hold thousands of Leads, while the four officers may hold about 120 between them. Imported Leads are therefore not routed on arrival. They wait in the Import pool and are handed out oldest first as officers get room, always leaving each officer some free places for new Leads from other sources. The First-contact deadline starts when a Lead is assigned. The Team lead gets one Task per import, not one per Lead (spike S17: 300 Leads gave 220 Tasks).

## Considered Options

- **Route each row on arrival.** Rejected: most Leads would escalate, and fresh web and hotline Leads would find every officer full.
- **Ignore the limits for imports.** Rejected: officers would hold hundreds of Leads past their deadline.

## Consequences

- A large file takes days or weeks to be worked. Managers see how many Leads wait and for how long.
- The number of free places is a setting (ADR 0011).
