# External systems call our API facade, not Twenty's generated API

Outside systems (web forms, ETL) call a thin API service of ours, which writes to Twenty. Twenty's auto-generated REST/GraphQL changes when objects or fields are renamed and cannot express "match a Person by phone, then attach" or idempotent batch loads in one call; the facade gives outside teams a stable contract and gives us one place for matching, validation and idempotency.

## Considered Options

- **Twenty logic functions with HTTP routes**, inside our Twenty App. Rejected: function timeouts limit large account batches, the contract would follow Twenty's runtime rather than our OpenAPI spec, and that runtime is young. The full design already has an import service (SA-02); this facade is its seed.

## Consequences

The facade writes to Twenty with one API key bound to a dedicated Integration role (create/update Person, Opportunity, Financial Account, Case; no deletes, no settings). Human roles cannot edit Financial Account fields, so imported data changes only through this path.
