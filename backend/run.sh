#!/usr/bin/env bash
set -euo pipefail

python manage.py migrate --noinput
python manage.py createcachetable
if [[ "${PUBLISH_SAMPLE_TOURS:-0}" == 1 ]]; then
    python manage.py import_catalog --publish-samples
else
    python manage.py import_catalog
fi
python manage.py collectstatic --noinput

(
    while python manage.py expire_reservations; do
        sleep 60
    done
    exit 1
) &
expiry_pid=$!
"$@" &
server_pid=$!

trap 'kill "$expiry_pid" "$server_pid" 2>/dev/null || true; wait 2>/dev/null || true' EXIT
trap 'exit 0' TERM INT
wait -n "$expiry_pid" "$server_pid"
