# The repo's Twenty App is the workspace Custom application, with its identifier injected at apply

Only Twenty's per-workspace "Custom application" may declare roles that people or API keys can hold, and field-level read-only permissions. We need both: the Sales, Service, Manager and Integration roles, and read-only Financial Accounts. So the Twenty App in this repo is applied **as** that Custom application rather than as an app of its own.

The Custom application's `universalIdentifier` is generated fresh for every workspace, so the repo never hard-codes it. `make apply` (built in issue #3) reads it from `currentWorkspace.workspaceCustomApplication` and passes it to `defineApplication` through an environment variable. The default role identifier is the same in every workspace and is written in source.

## Consequences

- The App holds only entities we author. Pulled workspace defaults (Twenty's standard views, the Member role, demo workflows) are never committed: their identifiers belong to one workspace, and applying them to another creates duplicates (spike S3).
- The Custom application applies additively by default. Removing an entity from source does not delete it from the workspace; deletions need `twenty app apply --prune` and a check of `twenty app plan` first.
- A separate, published app with its own fixed identifier was rejected because it could not hold user or API-key roles or field permissions.
