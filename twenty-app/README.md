# Finance CRM: Twenty App

The data model, roles and views of the Finance CRM, declared with `twenty-sdk`. It is applied to the workspace **as the workspace Custom application** (see `docs/adr/0007-app-is-the-workspace-custom-application.md`).

Don't run `twenty app apply` here directly. From the repo root, run:

```bash
make apply
```

`make apply`:
1. signs the CLI in with the admin key from `compose/workspace.env`
2. looks up this workspace's Custom application ID
3. applies the App
4. makes sure the facade has an API key with the Integration role

## Rules

- **Only entities we author.** Never commit files from `twenty app pull`: pulled defaults carry another workspace's identifiers and would be created again as duplicates.
- **One `export default define…()` per file.** The CLI ignores named exports.
- **New identifiers must be UUID v4** (`uuidgen | tr A-Z a-z`). Never change an identifier once applied.
- **Removing an entity from source does not delete it.** The Custom application applies additively; deletions need `--prune`, after checking `twenty app plan`.

The Twenty docs index is in `AGENTS.md`.
