# Staff workflows are Twenty workflows defined in the App

Routing, first-contact and Case deadlines, escalations, callbacks, checklists and the stage-move button are built as Twenty's own workflows, defined in code in `twenty-app/` (`defineWorkflow`, `defineLogicFunction`) and applied with `make apply`, so they are versioned, reviewed and tested like the rest of the App. Twenty v2.65.0 gives workflows on the free edition with no entitlement (spike of Dec 18, 2026): manual, scheduled and record-event triggers, record steps, forms, branches, delays and a round-robin pick. The facade keeps the rules for writes from outside systems (ADR 0002, ADR 0004); workflows handle what happens to a record once it is in the CRM, whoever wrote it.

## Considered Options

- **Our own worker** watching Twenty and acting on it. Rejected: a new service on a VPS at its memory limit, and a second place for rules that Twenty can hold itself.
- **More facade code.** Rejected: the facade sees only outside writes, not records created or changed on screen.
- **Workflows built by hand in Twenty's workflow editor.** Rejected: not in git, not reviewable, and lost on a rebuild.

## Consequences

- Code steps and logic functions need `LOGIC_FUNCTION_TYPE=LOCAL` on Twenty's server and worker; it is off by default in production, so every code step fails today. It is turned on only if spike S9 shows the memory and isolation are acceptable. If not, workflows use no-code steps only, and working-hours deadlines become calendar-hours deadlines, a recorded gap.
- Only Admin may edit workflows. Managers change behaviour through settings records (ADR 0011), never through the workflow editor.
- Twenty's two demo workflows are deleted by bootstrap, as its demo records are.
