# The UI uses Twenty's own palette; no brand theming

The look of the CRM is improved inside what Twenty lets us configure: a consistent colour code from Twenty's named colours for stages, case types, priorities and statuses, colour-grouped boards, icons on views and the menu, designed record page layouts, the workspace logo and name, and light theme by default. The colour code and layouts come from a short design document made with the ui-ux-pro-max skill. Brand colours across the whole UI (primary colour, buttons, sidebar) are out of scope.

## Considered Options

- **A CSS override injected by a proxy in front of Twenty.** Rejected: unsupported, and it breaks on Twenty upgrades.
- **A fork of Twenty's front end, or a separate staff app.** Rejected, as in ADR 0004: too costly to build and keep, and the VPS has no room for another front end.

## Consequences

- If Twenty adds workspace theming, brand colours can be applied then.
- A colour means the same thing everywhere (for example, red is always overdue or lost), as the design document defines.
