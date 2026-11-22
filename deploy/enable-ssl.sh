#!/usr/bin/env bash
# Run manually by the owner after deployment. No DNS modifications.
set -euo pipefail
if [ "$(id -u)" -ne 0 ]; then echo 'این دستور باید با کاربر root اجرا شود.'; exit 1; fi
nginx -t
certbot --nginx --cert-name joorkonberim.ir -d joorkonberim.ir -d www.joorkonberim.ir --redirect
# Continue only after a certificate exists and certbot succeeded.
test -s /etc/letsencrypt/live/joorkonberim.ir/fullchain.pem
sed -i 's/^COOKIE_SECURE=.*/COOKIE_SECURE=true/' /etc/joorkonberim-v2.env
systemctl restart joorkonberim-api-v2
nginx -t
systemctl reload nginx
systemctl enable --now certbot.timer
printf '\nSSL فعال شد: https://joorkonberim.ir\n'
