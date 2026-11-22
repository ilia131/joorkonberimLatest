# جور کن بریم

وب‌سایت گردشگری فارسی با Next.js 16 و یک API مبتنی بر Django 5.2 LTS، Django REST Framework و PostgreSQL 16. واحد مبلغ در پایگاه داده، گزارش Excel و رابط سایت **تومان** است.

## توسعه

Docker Engine و Docker Compose v2 را نصب کنید. در پوشهٔ پروژه اجرا کنید:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml build
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d
docker compose exec backend python manage.py createsuperuser
docker compose logs -f backend
```

برای اجرای تعاملی ترکیب توسعه، `./scripts/dev.sh` را اجرا کنید.

سایت روی http://localhost:3000 و Swagger روی http://localhost:3000/api/docs/ در دسترس است. Redoc در `/api/redoc/`، فایل OpenAPI در `/api/schema/`، پنل Next.js در `/admin` و Django Admin در `/django-admin/` قرار دارد. پنل Next.js از حساب سایت استفاده می‌کند. Django Admin فرم ورود مستقل دارد.

ورود با موبایل و رمز عبور انجام می‌شود. ثبت‌نام و بازیابی با کلید حساب به SMS وابسته نیست. کوکی‌های JWT از نوع HttpOnly هستند و درخواست‌های تغییردهنده ابتدا از `GET /api/v1/auth/csrf/` توکن می‌گیرند. در محیط توسعه، اگر پورت یا میزبان سایت عوض شد، مبدأ جدید را در `CSRF_TRUSTED_ORIGINS` درج کنید. برای ابزارهایی که کوکی مرورگر را ندارند، درخواست‌های API با هدر `Authorization: Bearer …` نیز پشتیبانی می‌شوند.

در اولین راه‌اندازی، دستور `import_catalog` مقصدها و تورهای فایل اصلی را یک‌بار وارد می‌کند و ویرایش‌های مدیر را بازنویسی نمی‌کند. تورهای نمونه در توسعه برای آزمایش گردش‌کار منتشر می‌شوند. در استقرار تازهٔ تولید، نمونه‌ها به‌صورت پیش‌نویس وارد می‌شوند. مقصدهای مرجعی که فقط در تورها آمده‌اند به‌صورت غیرفعال وارد می‌شوند.

## پرداخت و ظرفیت

1. مدیر در بخش اطلاعات کارت بانکی، یک حساب مقصد فعال ثبت می‌کند.
2. کاربر پس از ورود، اطلاعات مسافران را می‌فرستد. سرور مبلغ را محاسبه می‌کند و تا ۳۰ دقیقه جا نگه می‌دارد.
3. کاربر تصویر یا PDF رسید، شماره پیگیری و در صورت تمایل چهار رقم آخر کارت را ثبت می‌کند. سرویس انقضا هر دقیقه اجرا می‌شود. با ارسال به‌موقع رسید، جا تا تصمیم مدیر حفظ می‌شود.
4. مدیر رسید را از لینک محافظت‌شده باز می‌کند. تأیید، رزرو را قطعی می‌کند و ظرفیت دوباره کسر نمی‌شود. رد پرداخت به توضیح نیاز دارد و مهلت ۳۰ دقیقه‌ای تازه‌ای برای ارسال مجدد می‌دهد.
5. کاربر نتیجه، رسید و دلیل رد را در حساب خود می‌بیند. تغییر تاریخ رزرو قطعی با درخواست کاربر، بررسی مدیر و انتقال ظرفیت بین دو تور انجام می‌شود.

به گروه بازبین، علاوه بر Staff، مجوز `payments.view_payment` برای مشاهدهٔ صف و رسید و `payments.review_payment` برای تصمیم بدهید. مدیریت تغییر تاریخ و لغو به `reservations.manage_reservation` نیاز دارد. دسترسی فهرست‌ها و ویرایش داده‌های مدیریتی بر اساس مجوز Django هر مدل است. درآمد با جمع رسیدهای تأییدشده محاسبه می‌شود. لغو رزرو تراکنش بانکی یا بازپرداخت ثبت نمی‌کند.

## اجرای معمول و تولید

ساخت و اجرای پایه با `docker compose build` و `docker compose up -d` انجام می‌شود. در تولید، فایل محیط را بیرون از Git نگه دارید. `DJANGO_SETTINGS_MODULE=config.settings.production`، یک `DJANGO_SECRET_KEY` تصادفی بلند، رمز قوی PostgreSQL، میزبان‌های مجاز و مبدأ HTTPS واقعی را تنظیم کنید. `CATALOG_PROXY_HTTPS=1` می‌گذارد Next.js کاتالوگ را از شبکهٔ داخلی با اعلام طرح HTTPS بخواند.

یک reverse proxy مورد اعتماد با TLS جلوی پورت loopback سرویس Nginx پروژه قرار دهید و `X-Forwarded-Proto` و `Host` را از اتصال واقعی تنظیم کنید. بک‌اند و PostgreSQL را مستقیماً در اینترنت منتشر نکنید. پیکربندی تولید، تنظیم گواهی دامنه و کنترل بکاپ به محیط استقرار وابسته‌اند.

بک‌اند پیش از اجرای Gunicorn، migration و collectstatic را انجام می‌دهد. `docker compose exec backend python manage.py migrate` برای اجرای دستی در دسترس است. `docker compose down` volumeها را حفظ می‌کند. تصویر تور، مقصد و آواتار در volume عمومی قرار دارند. رسیدها در volume خصوصی جدا هستند و تنها از مسیرهای بررسی‌شده با مجوز یا مالکیت ارائه می‌شوند.

## بکاپ PostgreSQL و مدیا

```bash
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > joorkon-postgres.dump
docker compose exec -T backend tar -C /app -czf - media private-media > joorkon-media.tar.gz
```

نسخه‌های پشتیبان شامل دادهٔ خصوصی مسافر و رسید هستند. دسترسی و دورهٔ نگهداری آن‌ها را مطابق محیط استقرار تنظیم کنید.

## ساختار و تست

- `backend/config` تنظیمات Django، مسیرها و WSGI/ASGI را دارد. `backend/apps` مدل‌ها، migrationها، سرویس‌ها، DRF و Django Admin را بر اساس حوزه تقسیم می‌کند.
- `frontend/app` صفحات سایت و پنل مدیریت را دارد. `frontend/components` فرم‌های رزرو، رسید و حساب را در کنار کامپوننت‌های اصلی نگه می‌دارد.
- `docker-compose.yml` سرویس‌های PostgreSQL، Django، Next.js و Nginx را تعریف می‌کند. `docker-compose.dev.yml` حالت توسعه و hot reload را فعال می‌کند.
- کد و دستورالعمل قدیمی FastAPI برای بررسی و بازیابی در منبع و `docs/legacy-fastapi.md` موجودند. اسکریپت‌های `deploy/` قدیمی مربوط به FastAPI هستند.

```bash
docker compose exec backend python manage.py test apps.dashboard
docker compose exec backend python manage.py spectacular --validate --fail-on-warn --file /tmp/schema.yaml
cd frontend
npm ci
npm run typecheck
API_INTERNAL_URL=http://backend:8000 npm run build
```

آزمون مرورگر `frontend/tests/booking-smoke.cjs` برای محیط آزمایشی است. با یک تور منتشرشدهٔ آینده، ظرفیت آزاد، کارت آزمایشی و مدیر آزمایشی اجرا کنید. متغیرهای `E2E_STAFF_PHONE` و `E2E_STAFF_PASSWORD` را در محیط تنظیم کنید. پس از نصب Chromium با Playwright، از پوشهٔ فرانت `node tests/booking-smoke.cjs` را اجرا کنید. برای مرورگر نصب‌شده، مسیر باینری را با `E2E_CHROMIUM` و برای نشانی یا تور دیگر از `E2E_ORIGIN` و `E2E_TOUR_SLUG` استفاده کنید.

نسخهٔ Production به‌طور پیش‌فرض از تنظیمات امن Django و Nginx کانتینری استفاده می‌کند. راهنمای [استقرار](docs/deployment.fa.md)، [گزارش مهاجرت](docs/migration-report.fa.md) و [چک‌لیست](docs/production-checklist.fa.md) را ببینید.

بنرهای فعال بر اساس زمان و ترتیب در اسلایدر خانه نمایش داده می‌شوند. کد تخفیف هنگام ایجاد رزرو بررسی و مبلغ اصلی، میزان تخفیف و مبلغ نهایی ثبت می‌شود. اعتبار عرضه و سقف استفاده در زمان رزرو اعمال می‌شوند. تغییر کد در پنل، مبلغ یک رزرو موجود را تغییر نمی‌دهد و مدیر هنگام تأیید رسید با همان مبلغ قفل‌شده تطبیق می‌دهد.
