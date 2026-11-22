#!/usr/bin/env bash
set -euo pipefail
backup=/root/joorkonberim-backups/20261106-before-replacement
if [ -L /opt/joorkonberim ]; then unlink /opt/joorkonberim; fi
if [ -d "$backup/previous-project" ]; then mv "$backup/previous-project" /opt/joorkonberim; fi
cp "$backup/nginx.before.conf" /etc/nginx/sites-available/joorkonberim
nginx -t
systemctl enable --now joorkonberim-backend joorkonberim-frontend
systemctl reload nginx
systemctl disable --now joorkonberim-api-v2 joorkonberim-web-v2
