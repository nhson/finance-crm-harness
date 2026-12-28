#!/usr/bin/env bash
# Applies the Twenty App to the VPS from this laptop (docs/deployment.md section 8, step 3): what a
# deploy does not do. It talks to the VPS only through the CRM's public HTTPS API.
#
#   1. checks this checkout is main, clean and the same as origin/main: what was deployed
#   2. checks no deploy is still running and the last one did not fail (needs the GitHub CLI)
#   3. waits until the CRM answers
#   4. runs scripts/apply.mjs against it, once more if the server was too slow to answer
#   5. says if the facade's Integration key changed (it must then go into Coolify) and checks the
#      facade answers
#
# The VPS's URLs and credentials come from the workspace file the first-run scripts wrote
# (VPS_ENV_FILE, default ~/.config/finance-crm/vps-workspace.env). No secret is printed.
#
# Usage: scripts/apply-vps.sh [--yes]      (make apply-vps)
#   --yes                  do not ask before applying
#   ALLOW_ANY_CHECKOUT=1   skip step 1, e.g. to apply a branch on purpose
set -euo pipefail

cd "$(dirname "$0")/.."
ENV_FILE="${VPS_ENV_FILE:-$HOME/.config/finance-crm/vps-workspace.env}"
ASSUME_YES=0
[ "${1:-}" = "--yes" ] && ASSUME_YES=1

say() { printf '\n== %s\n' "$*"; }
fail() { printf '\n✗ %s\n' "$*" >&2; exit 1; }
value() { sed -n "s/^$1=//p" "$ENV_FILE" | tail -1; }
fingerprint() { value TWENTY_INTEGRATION_API_KEY | shasum -a 256 | cut -c1-12; }

[ -f "$ENV_FILE" ] || fail "No $ENV_FILE. The VPS has not been bootstrapped from this laptop: see docs/deployment.md section 8."
CRM_URL="${VPS_CRM_URL:-$(value TWENTY_URL)}"
FACADE_URL="$(value VPS_FACADE_URL)"
[ -n "$CRM_URL" ] || fail "No TWENTY_URL in $ENV_FILE: set VPS_CRM_URL=https://crm.<host>."
[ -n "$(value VPS_FACADE_CRM_KEY)" ] || fail "No VPS_FACADE_CRM_KEY in $ENV_FILE: copy SERVICE_HEX_32_FACADECRM from Coolify (docs/deployment.md section 8). Without it staff cannot enter or refer Leads."
case "$CRM_URL" in
  http://localhost* | http://127.*) fail "TWENTY_URL in $ENV_FILE is the local stack ($CRM_URL), not the VPS." ;;
esac

say "1. The checkout"
if [ "${ALLOW_ANY_CHECKOUT:-0}" = 1 ]; then
  echo "Skipped (ALLOW_ANY_CHECKOUT=1): applying $(git rev-parse --abbrev-ref HEAD) at $(git rev-parse --short HEAD)."
else
  git fetch -q origin main
  [ "$(git rev-parse --abbrev-ref HEAD)" = main ] || fail "Not on main. Run: git checkout main && git pull"
  [ -z "$(git status --porcelain -- twenty-app scripts)" ] || fail "twenty-app/ or scripts/ has uncommitted changes."
  [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || fail "main is not the same as origin/main. Run: git pull"
  echo "main at $(git rev-parse --short HEAD), the same as origin/main."
fi

say "2. The deploy"
if command -v gh >/dev/null && gh auth status >/dev/null 2>&1; then
  runs="$(gh run list --workflow Deploy --branch main --limit 10 --json status,conclusion,headSha \
    -q '.[] | "\(.status) \(.conclusion) \(.headSha[0:7])"')"
  if grep -qv '^completed' <<<"$runs"; then
    fail "A deploy is still running. Wait for it (gh run watch) and run this again."
  fi
  last="$(grep -v ' skipped ' <<<"$runs" | head -1 || true)"
  case "$last" in
    "completed success "*) echo "Last deploy succeeded (${last##* })." ;;
    "") echo "No recent deploy found: carrying on." ;;
    *) fail "The last deploy did not succeed ($last). Fix it before applying the App." ;;
  esac
else
  echo "GitHub CLI not signed in: not checked. Make sure the last deploy in GitHub Actions succeeded."
fi

say "3. The CRM at $CRM_URL"
for i in $(seq 1 30); do
  curl -fsS -o /dev/null --max-time 10 "$CRM_URL/healthz" && break
  [ "$i" = 30 ] && fail "$CRM_URL/healthz did not answer for 5 minutes."
  sleep 10
done
echo "Answering."

if [ "$ASSUME_YES" != 1 ]; then
  printf '\nApply twenty-app/ to %s now? [y/N] ' "$CRM_URL"
  read -r answer
  [ "$answer" = y ] || [ "$answer" = Y ] || fail "Not applied."
fi

say "4. Apply"
key_before="$(fingerprint)"
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
apply() { SERVER_URL="$CRM_URL" WORKSPACE_ENV_FILE="$ENV_FILE" node scripts/apply.mjs 2>&1 | tee "$log"; }
if ! apply; then
  # A big change can take the server longer than the CLI waits; the sync usually finishes anyway.
  if grep -qE 'did not answer within|Could not reach|fetch failed' "$log"; then
    echo "The server was slow or restarting: trying again in 60 seconds (applying twice is safe)."
    sleep 60
    apply || fail "The apply failed twice. See the output above, and the server's memory in Coolify."
  else
    fail "The apply failed: see the output above."
  fi
fi

say "5. Afterwards"
if [ "$(fingerprint)" != "$key_before" ]; then
  echo "⚠ A new Integration API key was created for the facade. Copy it into Coolify's"
  echo "  TWENTY_INTEGRATION_API_KEY, then press Redeploy. Show it with:"
  echo "    sed -n 's/^TWENTY_INTEGRATION_API_KEY=//p' \"$ENV_FILE\""
else
  echo "The facade's Integration key is unchanged."
fi
if [ -n "$FACADE_URL" ]; then
  if curl -fsS --max-time 10 "$FACADE_URL/health" >/dev/null; then
    echo "The facade at $FACADE_URL answers and reaches Twenty."
  else
    echo "⚠ The facade at $FACADE_URL/health does not answer ok: check it in Coolify."
  fi
fi
echo
echo "✓ Applied to $CRM_URL. Check memory in Coolify over the next day (B13)."
