#!/usr/bin/env bash
set -euo pipefail
backup=/root/joorkonberim-backups/20261106-before-replacement
# Validate staging services before touching the existing vhost.
test "$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3100/)" = 200
curl -fsS http://127.0.0.1:8100/api/health | grep -q '"ok"'
gzip -t "$backup/project-and-config.tar.gz"
cp /etc/nginx/sites-available/joorkonberim "$backup/nginx.before.conf"
install -m 644 /opt/work/nginx-http.conf /etc/nginx/sites-available/joorkonberim
if ! nginx -t; then cp "$backup/nginx.before.conf" /etc/nginx/sites-available/joorkonberim; exit 1; fi
systemctl reload nginx
ready=false
for attempt in 1 2 3 4 5 6 7 8 9 10; do
 if curl -fsS -H 'Host: joorkonberim.ir' http://127.0.0.1/api/health | grep -q '"ok"'; then ready=true; break; fi
 sleep 1
done
if [ "$ready" != true ]; then
 cp "$backup/nginx.before.conf" /etc/nginx/sites-available/joorkonberim
 systemctl reload nginx
 exit 1
fi
systemctl enable joorkonberim-api-v2 joorkonberim-web-v2
systemctl disable --now joorkonberim-backend joorkonberim-frontend
# Preserve the previous project privately; remove it from the live project path.
if [ -d /opt/joorkonberim ] && [ ! -L /opt/joorkonberim ]; then
 mv /opt/joorkonberim "$backup/previous-project"
 ln -s /opt/joorkonberim-v2/current /opt/joorkonberim
fi
install -m 700 /opt/work/enable-ssl.sh /root/joorkonberim-enable-ssl.sh
printf '\nNew site is live over HTTP. DNS was not changed. SSL awaits owner.\n'
systemctl is-active joorkonberim-api-v2 joorkonberim-web-v2
