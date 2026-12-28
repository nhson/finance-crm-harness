#!/usr/bin/env bash
# Backs up the CRM's database and uploaded files, and copies them to S3-type storage
# (docs/deployment.md section 13; Phase 1b spec 5.1). Needs only Docker and curl on the machine.
#
#   backup.sh                  make a backup, check it, copy it off the server, delete old local ones
#   backup.sh list             list the backups in the storage
#   backup.sh get <name|latest> <folder>   download one and check its checksums
#   backup.sh check <name|latest>          download one, restore its database into a throwaway
#                              PostgreSQL and compare every table's record count. Touches no CRM
#
# Each backup is a folder named by its UTC time, 2027-01-04T193000Z, holding:
#   db.dump        the database (pg_dump custom format)
#   files.tar.gz   Twenty's file storage: uploaded files and the App's built code
#   counts.txt     records per table, read from the same snapshot as the dump
#   SHA256SUMS
#
# Any failed step ends with a non-zero exit, and nothing is uploaded unless pg_restore can read the
# whole dump. If BACKUP_PING_URL is set it is called after each run, with /fail added on failure:
# a monitor such as healthchecks.io then also notices a run that never happened.
#
# Settings come from the environment or from BACKUP_ENV_FILE (default /etc/crm-backup.env, mode 600;
# template: deploy/crm-backup.env.example). No secret is printed or put on a command line.
set -euo pipefail
umask 077

RCLONE_IMAGE=rclone/rclone:1.76.1
POSTGRES_IMAGE=postgres:16
STORAGE_PATH=/app/packages/twenty-server/.local-storage
# Every table's record count, one "schema.table|count" a line.
COUNTS_SQL="select format('%I.%I', n.nspname, c.relname), (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and n.nspname not in ('pg_catalog', 'information_schema') order by 1"

say() { printf '%s  %s\n' "$(date -u +%H:%M:%S)" "$*"; }
fail() { printf '✗ %s\n' "$*" >&2; exit 1; }

ENV_FILE="${BACKUP_ENV_FILE:-/etc/crm-backup.env}"
if [ -f "$ENV_FILE" ]; then set -a; . "$ENV_FILE"; set +a; fi
BACKUP_DIR="${BACKUP_DIR:-/srv/backups}"
BACKUP_KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
[[ "$BACKUP_KEEP_DAYS" =~ ^[1-9][0-9]*$ ]] || fail "BACKUP_KEEP_DAYS must be a whole number of days, 1 or more."

work=''
pinging=0
finish() {
  local status=$?
  [ -z "$work" ] || rm -rf "$work"
  if [ "$pinging" = 1 ] && [ -n "${BACKUP_PING_URL:-}" ]; then
    local url="$BACKUP_PING_URL"
    [ "$status" = 0 ] || url="$url/fail"
    # Through stdin: the address is a secret, and a command line shows in the process list.
    printf 'url = "%s"\n' "$url" | curl -fsS -o /dev/null --max-time 10 --retry 3 -K - || echo "✗ The monitor could not be told (BACKUP_PING_URL)." >&2
  fi
  [ "$status" = 0 ] || echo "✗ FAILED (exit $status)" >&2
  exit "$status"
}
trap finish EXIT

need_storage() {
  local name
  for name in BACKUP_S3_ENDPOINT BACKUP_S3_BUCKET BACKUP_S3_ACCESS_KEY_ID BACKUP_S3_SECRET_ACCESS_KEY; do
    [ -n "${!name:-}" ] || fail "$name is not set (in $ENV_FILE or the environment)."
  done
  REMOTE="offsite:$BACKUP_S3_BUCKET/${BACKUP_S3_PREFIX:-crm}"
  export RCLONE_CONFIG_OFFSITE_TYPE=s3
  export RCLONE_CONFIG_OFFSITE_PROVIDER="${BACKUP_S3_PROVIDER:-Cloudflare}"
  export RCLONE_CONFIG_OFFSITE_REGION="${BACKUP_S3_REGION:-auto}"
  export RCLONE_CONFIG_OFFSITE_ENDPOINT="$BACKUP_S3_ENDPOINT"
  export RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY_ID"
  export RCLONE_CONFIG_OFFSITE_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_ACCESS_KEY"
  # A key limited to one bucket may not ask whether the bucket exists.
  export RCLONE_CONFIG_OFFSITE_NO_CHECK_BUCKET=true
}

# rclone <folder to mount at /data> <arguments>. The keys go by name, so no command line shows them.
rclone() {
  local folder="$1"; shift
  docker run --rm --memory 256m --user "$(id -u):$(id -g)" ${BACKUP_DOCKER_NETWORK:+--network "$BACKUP_DOCKER_NETWORK"} \
    -e RCLONE_CONFIG_OFFSITE_TYPE -e RCLONE_CONFIG_OFFSITE_PROVIDER -e RCLONE_CONFIG_OFFSITE_REGION \
    -e RCLONE_CONFIG_OFFSITE_ENDPOINT -e RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID \
    -e RCLONE_CONFIG_OFFSITE_SECRET_ACCESS_KEY -e RCLONE_CONFIG_OFFSITE_NO_CHECK_BUCKET \
    -e RCLONE_CONFIG=/dev/null -v "$folder:/data" "$RCLONE_IMAGE" --transfers 1 --s3-upload-concurrency 1 "$@"
}

# The one running container of a CRM service. CRM_PROJECT picks the Compose project when several match.
container() {
  local ids
  ids="$(docker ps -q --filter "label=com.docker.compose.service=$1" ${CRM_PROJECT:+--filter "label=com.docker.compose.project=$CRM_PROJECT"})"
  [ -n "$ids" ] || fail "No running container for the service '$1'."
  [ "$(wc -l <<<"$ids")" -eq 1 ] || fail "More than one container for the service '$1': set CRM_PROJECT to the CRM's Compose project (docker compose ls)."
  echo "$ids"
}

backup() {
  pinging=1
  need_storage
  local db server name target
  db="$(container db)"
  server="$(container server)"
  mkdir -p "$BACKUP_DIR"
  name="$(date -u +%Y-%m-%dT%H%M%SZ)"
  target="$BACKUP_DIR/$name"
  work="$BACKUP_DIR/.partial-$name"
  mkdir "$work"

  say "Backup $name: the database"
  # One transaction holds the snapshot that both the dump and the counts read, so they always agree
  # although people keep working. The counts go through a file, because the dump takes stdout.
  local counts_file="/tmp/crm-backup-counts-$name"
  docker exec -i -e COUNTS_SQL="$COUNTS_SQL" -e COUNTS_FILE="$counts_file" "$db" bash -s >"$work/db.dump" <<'IN_DB'
set -euo pipefail
umask 077
trap 'rm -f "$COUNTS_FILE.part"' EXIT
coproc SESSION { psql -XAtq -v ON_ERROR_STOP=1 -U postgres -d default; }
to="${SESSION[1]}" from="${SESSION[0]}" pid="$SESSION_PID"
echo 'begin isolation level repeatable read read only; select pg_export_snapshot();' >&"$to"
read -r -t 60 snapshot <&"$from"
pg_dump -U postgres -Fc --snapshot="$snapshot" default
printf '%s;\n\\echo done\n' "$COUNTS_SQL" >&"$to"
while read -r -t 300 line <&"$from" && [ "$line" != done ]; do echo "$line"; done >"$COUNTS_FILE.part"
[ "${line:-}" = done ]
echo '\q' >&"$to"
wait "$pid"
mv "$COUNTS_FILE.part" "$COUNTS_FILE"
IN_DB
  docker exec "$db" cat "$counts_file" >"$work/counts.txt"
  docker exec "$db" rm -f "$counts_file"
  [ -s "$work/counts.txt" ] || fail "The record counts are empty."

  # Reads every byte of the dump, not only its table of contents.
  docker exec -i "$db" pg_restore -l <"$work/db.dump" >/dev/null || fail "pg_restore cannot read the dump. Nothing was uploaded."
  docker exec -i "$db" pg_restore -f /dev/null <"$work/db.dump" || fail "The dump is damaged. Nothing was uploaded."

  say "The uploaded files"
  docker exec "$server" tar -C "$STORAGE_PATH" -czf - . >"$work/files.tar.gz"
  docker exec -i "$server" tar -tzf - <"$work/files.tar.gz" >/dev/null || fail "The archive of uploaded files is damaged. Nothing was uploaded."

  # The checksums are made and checked inside a container, the same on every machine.
  docker run --rm --network none --user "$(id -u):$(id -g)" -v "$work:/data" -w /data --entrypoint sh "$POSTGRES_IMAGE" -c 'sha256sum db.dump files.tar.gz counts.txt > SHA256SUMS'
  mv "$work" "$target"
  work=''
  say "Kept on this machine: $target ($(du -sh "$target" | cut -f1))"

  say "The copy off this server"
  { rclone "$target" copy /data "$REMOTE/$name" && rclone "$target" check /data "$REMOTE/$name"; } \
    || fail "The copy off this server failed: check the BACKUP_S3_ settings and the storage. The backup is only on this machine."

  # Only after a good copy, and only folders this script named: while copies fail, nothing goes.
  find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -name '20[0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9][0-9][0-9][0-9][0-9]Z' \
    -mtime "+$((BACKUP_KEEP_DAYS - 1))" -print -exec rm -rf {} + | sed 's/^/Deleted, over the age limit: /'
  [ -n "${BACKUP_PING_URL:-}" ] || say "Warning: BACKUP_PING_URL is not set, so nobody is told when a backup fails or does not run."
  say "Done: $name is at $REMOTE/$name"
}

list() { need_storage; rclone "$PWD" lsf --dirs-only "$REMOTE" | sed 's,/$,,' | sort; }

get() {
  need_storage
  local name="$1" folder="$2"
  if [ "$name" = latest ]; then name="$(list | tail -1)"; fi
  [[ "$name" =~ ^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{6}Z$ ]] || fail "No backup named '$name'. See: backup.sh list"
  mkdir -p "$folder"
  folder="$(cd "$folder" && pwd)"
  [ -z "$(ls -A "$folder")" ] || fail "$folder is not empty."
  say "Downloading $name to $folder"
  rclone "$folder" copy "$REMOTE/$name" /data
  docker run --rm --network none -v "$folder:/data:ro" -w /data --entrypoint sha256sum "$POSTGRES_IMAGE" -c SHA256SUMS \
    || fail "$name is incomplete or damaged."
}

check() {
  work="$(mktemp -d)"
  get "$1" "$work/set"
  say "Restoring its database into a throwaway PostgreSQL"
  docker run --rm -i --network none --memory 512m -e POSTGRES_HOST_AUTH_METHOD=trust -e COUNTS_SQL="$COUNTS_SQL" \
    -v "$work/set:/backup:ro" --entrypoint bash "$POSTGRES_IMAGE" -s >"$work/restored.txt" <<'IN_CHECK'
set -euo pipefail
docker-entrypoint.sh postgres >/tmp/log 2>&1 &
# Over TCP: while it initialises, the image runs a first server on the socket only.
for i in $(seq 1 60); do pg_isready -q -h 127.0.0.1 -U postgres && break; [ "$i" -lt 60 ] || { cat /tmp/log >&2; exit 1; }; sleep 1; done
createdb -h 127.0.0.1 -U postgres default
pg_restore -h 127.0.0.1 -U postgres -d default --exit-on-error /backup/db.dump
psql -h 127.0.0.1 -XAtq -v ON_ERROR_STOP=1 -U postgres -d default -c "$COUNTS_SQL"
IN_CHECK
  diff "$work/set/counts.txt" "$work/restored.txt" || fail "The restored record counts differ from the backup's (< backup, > restored)."
  say "Good: $(wc -l <"$work/restored.txt" | tr -d ' ') tables, $(awk -F'|' '{ n += $2 } END { print n }' "$work/restored.txt") records, the same as when the backup was made."
}

case "${1:-backup}" in
  backup) [ $# -le 1 ] || fail "Usage: backup.sh"; backup ;;
  list) list ;;
  get) [ $# = 3 ] || fail "Usage: backup.sh get <name|latest> <folder>"; get "$2" "$3" ;;
  check) [ $# = 2 ] || fail "Usage: backup.sh check <name|latest>"; check "$2" ;;
  *) fail "Usage: backup.sh [list | get <name|latest> <folder> | check <name|latest>]" ;;
esac
