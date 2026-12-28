# Leads entered or imported by staff go through the facade

A Lead typed in by an officer, referred by a service agent or imported from a file is sent by the App's server code to the facade, which matches the Person by phone and national ID as it does for a web form (ADR 0005). The App has its own facade key (caller `crm`), limited to the routes it needs, which never reaches the browser. This keeps one place that decides who a Person is.

## Considered Options

- **Twenty's own file import and create form.** Rejected: a phone is not unique in the CRM, so nothing there would stop a second record for the same Person.
- **Matching again inside the App.** Rejected: two copies of the rule would drift apart, and a wrong match shows one customer's balances to another.

## Consequences

- Entering a Lead on screen needs the facade to be running.
- The facade gains optional fields that only the `crm` caller may send, such as the owner.
- Twenty's own import stays unavailable to staff roles.
