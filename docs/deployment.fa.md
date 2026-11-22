# راه‌اندازی جور کن بریم

افزونهٔ Docker Compose نسخهٔ ۲ و Docker با BuildKit لازم است. Compose سرویس‌های PostgreSQL 16، Django با Gunicorn، Next.js و Nginx را اجرا می‌کند. پورت Nginx پروژه فقط روی loopback میزبان باز است.

## محیط و اجرای اولیه

۱. کپی خصوصی `.env.example` را به `.env` تبدیل کنید و دسترسی آن را با `chmod 600 .env` محدود کنید. مقادیر پایگاه را تنظیم کنید. کلید Django را با `python3 -c 'import secrets; print(secrets.token_urlsafe(64))'` در ترمینال خصوصی بسازید.
۲. دامنهٔ واقعی را به `DJANGO_ALLOWED_HOSTS` اضافه کنید و مبدأ HTTPS همان دامنه را در `CSRF_TRUSTED_ORIGINS` بگذارید. میزبان داخلی `backend` برای ارتباط Next.js و health check لازم است. در معماری هم‌مبدأ، CORS می‌تواند خالی باشد.
۳. با `ss -ltn` پورت خالی برای `FRONTEND_PORT` پیدا کنید. نشانی داخلیِ پیش‌فرض Next.js از build argument خوانده می‌شود و `http://backend:8000` است. تغییر آن نیاز به ساخت مجدد ایمیج فرانت دارد.

```bash
docker compose config --quiet
docker compose build
docker compose up -d --wait
docker compose ps
docker compose exec backend python manage.py createsuperuser
docker compose logs --tail 100 backend frontend proxy db
```

بک‌اند پس از healthy شدن PostgreSQL، migration، ساخت جدول cache، واردکردن کاتالوگ و collectstatic را اجرا می‌کند. Gunicorn و زمان‌بند انقضای رزرو پس از موفقیت این مراحل زیر نظارت همان کانتینر بک‌اند شروع می‌شوند. در صورت نیاز بعد از بکاپ، اجرای دستی با `docker compose exec backend python manage.py migrate` و `docker compose exec backend python manage.py collectstatic --noinput` ممکن است.

مدیر قبل از انتشار تورها و پذیرش رزرو، کارت مقصد و مجوزهای کارمندان را در پنل ثبت می‌کند. رسیدها در volume خصوصی و تصاویر عمومی در volume جداگانه نگهداری می‌شوند.

## دامنه و TLS در میزبان

تنظیمات فعال را با `nginx -T` بررسی کنید و از فایل‌های مرتبط بکاپ بگیرید. نمونهٔ `deploy/nginx-host.conf.example` را با دامنه، پورت loopback و مسیرهای گواهی واقعی تنظیم کنید. VPS مشترک باید همان پورت‌های ۸۰ و ۴۴۳ موجود را در Nginx میزبان حفظ کند. اگر گواهی ندارید، ابتدا فقط بلوک ۸۰ را برای webroot نصب کنید و سپس گواهی بگیرید:

```bash
sudo nginx -t
sudo systemctl reload nginx
sudo certbot certonly --webroot -w "$ACME_WEBROOT" -d "$PROJECT_DOMAIN"
sudo certbot renew --dry-run
```

پس از نصب بلوک HTTPS، دوباره `nginx -t` اجرا کنید و پیکربندی را reload کنید. هدر forwarded scheme در قالب میزبان از اتصال TLS تعیین می‌شود. با `curl -I "http://$PROJECT_DOMAIN/"` ریدایرکت و با `curl --fail "https://$PROJECT_DOMAIN/api/health"` دسترسی سرتاسری را بررسی کنید. مسیرهای `/admin`، `/django-admin/`، `/api/docs/`، فایل‌های عمومی و رسیدهای محافظت‌شده را هم آزمایش کنید. وضعیت زمان‌بند Certbot را با `systemctl list-timers` بررسی کنید.

## بکاپ، بازیابی و انتشار نسخه

```bash
umask 077
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > database.dump
docker compose exec -T backend tar -C /app -czf - media private-media > media.tar.gz
```

بازیابی را ابتدا روی پروژهٔ Compose جداگانه انجام دهید. فقط سرویس db را با `docker compose up -d --wait db` بالا بیاورید تا پیش از بازیابی، migrationهای بک‌اند اجرا نشوند.

```bash
docker compose exec -T db sh -c 'pg_restore --exit-on-error --no-owner -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < database.dump
docker compose run --rm --no-deps -T backend tar -C /app -xzf - < media.tar.gz
```

پیش از به‌روزرسانی از پایگاه و هر دو volume مدیا بکاپ بگیرید و نسخهٔ Git و ایمیج قبلی را ثبت کنید. سپس `git pull --ff-only`، `docker compose build` و `docker compose up -d --wait` را اجرا کنید. خطای migration را در لاگ بک‌اند بررسی کنید. بازگشت پس از migration ناسازگار باید با بکاپ تأییدشده و در محیط جدا تمرین شود. `docker compose down` volumeها را حفظ می‌کند.

## توسعه

فایل محیط تولید را از محیط توسعه جدا نگه دارید. با `./scripts/dev.sh` یا `docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build` اجرا کنید. اگر پورت یا hostname توسعه را تغییر دادید، مبدأ HTTP همان نشانی را در CSRF تنظیم کنید. در محیط‌های دارای CA خصوصی می‌توان CA را با BuildKit secret به نام `build_ca` در مرحلهٔ build معرفی کرد.

