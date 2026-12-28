#!/usr/bin/env bash
# Creates pipeline/.env and the Airflow admin password, both private to this machine (mode 600).
# Never overwrites existing values.
set -euo pipefail
cd "$(dirname "$0")/.."

env_file=pipeline/.env
if [ ! -f "$env_file" ]; then
  sed "s/^AIRFLOW_DB_PASSWORD=.*/AIRFLOW_DB_PASSWORD=$(openssl rand -hex 24)/" pipeline/.env.example > "$env_file"
  chmod 600 "$env_file"
  echo "Created $env_file"
fi

mkdir -p pipeline/.secrets pipeline/data/landing pipeline/data/out
passwords=pipeline/.secrets/passwords.json
if [ ! -f "$passwords" ]; then
  printf '{"admin": "%s"}\n' "$(openssl rand -hex 16)" > "$passwords"
  chmod 600 "$passwords"
  echo "Created the Airflow admin password in $passwords"
fi
