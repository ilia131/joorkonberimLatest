from .base import *

from django.core.exceptions import ImproperlyConfigured

SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
if len(SECRET_KEY) < 50 or SECRET_KEY.startswith(("development-", "local-development-")):
    raise ImproperlyConfigured("Set a strong deployment-specific DJANGO_SECRET_KEY.")
CACHES = {"default": {"BACKEND": "django.core.cache.backends.db.DatabaseCache", "LOCATION": "app_cache"}}
ALLOWED_HOSTS = os.environ["DJANGO_ALLOWED_HOSTS"].split(",")
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_SSL_REDIRECT = True
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = os.getenv("DJANGO_HSTS_INCLUDE_SUBDOMAINS") == "1"

DEBUG = False
required_database_settings = ("POSTGRES_DB", "POSTGRES_USER", "POSTGRES_PASSWORD", "POSTGRES_HOST")
if any(not os.environ.get(key) for key in required_database_settings):
    raise ImproperlyConfigured("Set the PostgreSQL connection settings in the deployment environment.")
if os.environ["POSTGRES_PASSWORD"] == "postgres":
    raise ImproperlyConfigured("Set a deployment-specific PostgreSQL password.")
