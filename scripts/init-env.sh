#!/usr/bin/env bash
# Creates compose/.env from the example with fresh secrets, or adds settings that are missing
# from an existing compose/.env. Never changes a value that is already there.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../compose"

secret_for() {
  case "$1" in
    PG_DATABASE_PASSWORD) openssl rand -hex 32 ;;
    ENCRYPTION_KEY | APP_SECRET) openssl rand -base64 32 ;;
    FACADE_API_KEYS) echo "webform:$(openssl rand -hex 24),etl:$(openssl rand -hex 24),service:$(openssl rand -hex 24),crm:$(openssl rand -hex 24)" ;;
    *) return 1 ;;
  esac
}

created=false
if [[ ! -f .env ]]; then
  : > .env
  created=true
fi

added=()
while IFS= read -r line; do
  [[ "$line" =~ ^([A-Z_]+)=(.*)$ ]] || continue
  key="${BASH_REMATCH[1]}"
  value="${BASH_REMATCH[2]}"
  grep -q "^${key}=" .env && continue
  if [[ "$value" == "replace_me" ]]; then value="$(secret_for "$key")"; fi
  echo "${key}=${value}" >> .env
  added+=("$key")
done < .env.example

# Callers added since a compose/.env was created get a key of their own; existing keys stay.
for caller in service crm; do
  keys="$(sed -n 's/^FACADE_API_KEYS=//p' .env)"
  if [[ -n "$keys" && ",$keys" != *",$caller:"* ]]; then
    sed -i.bak "s/^FACADE_API_KEYS=.*/&,$caller:$(openssl rand -hex 24)/" .env && rm -f .env.bak
    added+=("FACADE_API_KEYS ($caller)")
  fi
done

chmod 600 .env
if $created; then
  echo "compose/.env created"
elif (( ${#added[@]} )); then
  echo "compose/.env: added ${added[*]}"
fi
