#!/usr/bin/env bash
# Waits until every service is running and every service with a healthcheck is healthy.
# Usage: wait-healthy.sh [timeout-seconds]
set -euo pipefail
cd "$(dirname "$0")/../compose"
timeout="${1:-600}"
start=$(date +%s)
while true; do
  states=$(docker compose ps --all --format '{{.Service}} {{.State}} {{.Health}}')
  bad=$(echo "$states" | awk '($2 != "running") || ($3 != "" && $3 != "healthy")')
  if [[ -n "$states" && -z "$bad" ]]; then
    echo "All services healthy after $(( $(date +%s) - start ))s:"
    echo "$states"
    exit 0
  fi
  if (( $(date +%s) - start > timeout )); then
    echo "Timed out after ${timeout}s. Not ready:"
    echo "${bad:-no services found}"
    exit 1
  fi
  sleep 5
done
