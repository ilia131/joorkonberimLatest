from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.shortcuts import get_object_or_404
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularRedocView, SpectacularSwaggerView
from rest_framework.authentication import SessionAuthentication
from rest_framework.routers import DefaultRouter

from apps.accounts import api as accounts
from apps.accounts import schema as jwt_schema
from apps.content import api as content
from apps.content.models import Banner, FAQ
from apps.dashboard import api as dashboard, staff, django_admin
from apps.categories.models import TourCategory
from apps.destinations.models import Destination
from apps.discounts.models import Discount
from apps.payments import api as payments
from apps.payments.models import PaymentSettings
from apps.reservations import api as reservations
from apps.reviews.models import Review
from apps.tours import api as tours

router = DefaultRouter()
router.register("tours", tours.Tours, basename="tours")
router.register("admin/tours", staff.StaffTours)
router.register("admin/tour-images", staff.StaffImages)
router.register("admin/users", staff.StaffUsers)
for model, slug in ((TourCategory, "categories"), (Destination, "destinations"), (Banner, "banners"),
                    (FAQ, "faq"), (Discount, "discounts"), (Review, "reviews"), (PaymentSettings, "bank-settings")):
    router.register(f"admin/{slug}", staff.content_viewset(model))

def routes(prefix, entries):
    return [path(f"{prefix}{suffix}", view.as_view()) for suffix, view in entries]

urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("staff-receipt/<int:pk>/", admin.site.admin_view(
        payments.ProtectedReceipt.as_view(authentication_classes=[SessionAuthentication])
    ), name="django-receipt"),
    path("api/schema/", SpectacularAPIView.as_view(permission_classes=[]), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema")),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema")),
    path("api/health", content.health),
    path("api/settings", content.site_settings),
    path("api/consultations", content.ConsultationAPI.as_view()),
    path("api/group-requests", content.GroupAPI.as_view()),
    path("api/group-requests/summary", content.groups),
    path("api/v1/payments/<int:pk>/receipt/", payments.ProtectedReceipt.as_view(), name="receipt"),
]
for kind in ("tours", "destinations", "articles"):
    urlpatterns += [
        path(f"api/{kind}", content.legacy_catalog, {"kind": kind}),
        path(f"api/{kind}/<slug:slug>", content.legacy_catalog, {"kind": kind}),
    ]

urlpatterns += [
    path("api/v1/categories/", tours.Categories.as_view()),
    path("api/v1/content/faq/", content.FAQs.as_view()),
    path("api/v1/content/banners/", content.Banners.as_view()),
    path("api/v1/destinations/", tours.Destinations.as_view()),
    *routes("api/v1/auth/", [
        ("csrf/", accounts.CSRF), ("register/", accounts.Register), ("login/", accounts.Login),
        ("refresh/", accounts.Refresh), ("logout/", accounts.Logout), ("me/", accounts.Profile),
        ("change-password/", accounts.ChangePassword), ("recovery-key/", accounts.RotateRecovery), ("recover/", accounts.Recover),
    ]),
    *routes("api/v1/reservations/", [
        ("", reservations.Reservations), ("<int:pk>/", reservations.ReservationDetail),
        ("<int:pk>/change-date/", reservations.Changes), ("<int:pk>/change-requests/", reservations.Changes),
    ]),
    *routes("api/v1/payments/", [
        ("bank-info/", payments.BankInfo), ("submit-receipt/", payments.SubmitReceipt),
        ("my-payments/", payments.MyPayments), ("<int:pk>/", payments.PaymentDetail),
        ("<int:pk>/resubmit-receipt/", payments.ResubmitReceipt),
    ]),
    *routes("api/v1/dashboard/", [
        ("", dashboard.Overview), ("profile/", accounts.Profile), ("reservations/", reservations.Reservations),
        ("reservations/<int:pk>/", reservations.ReservationDetail), ("payments/", payments.MyPayments),
        ("favorites/", dashboard.Favorites), ("favorites/<int:pk>/", dashboard.FavoriteDetail),
        ("legacy-bookings/", dashboard.LegacyBookingHistory),
        ("notifications/", dashboard.Notifications), ("notifications/<int:pk>/read/", dashboard.ReadNotification),
    ]),
    *routes("api/v1/admin/", [
        ("overview/", staff.StaffOverview), ("payments/", staff.StaffPayments),
        ("payments/<int:pk>/", staff.StaffPaymentDetail), ("payments/export/", staff.ExportPayments),
        ("reservations/", staff.StaffReservations), ("reservations/<int:pk>/", staff.StaffReservationDetail),
        ("reservations/<int:pk>/cancel/", staff.CancelReservation),
        ("change-requests/", staff.StaffChanges),
    ]),
    path("api/v1/admin/payments/<int:pk>/approve/", staff.ReviewPayment.as_view(approved=True)),
    path("api/v1/admin/payments/<int:pk>/reject/", staff.ReviewPayment.as_view()),
    path("api/v1/admin/change-requests/<int:pk>/approve/", staff.ReviewChange.as_view(approved=True)),
    path("api/v1/admin/change-requests/<int:pk>/reject/", staff.ReviewChange.as_view()),
    path("api/v1/", include(router.urls)),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

if not settings.DEBUG:
    from django.http import FileResponse, Http404
    from django.utils._os import safe_join
    from pathlib import Path

    def public_image(request, name):
        path_to_file = Path(safe_join(settings.MEDIA_ROOT, name))
        if path_to_file.suffix.lower() not in (".jpeg", ".jpg", ".png", ".gif", ".webp", ".avif"):
            raise Http404()
        try:
            return FileResponse(path_to_file.open("rb"))
        except (FileNotFoundError, IsADirectoryError) as exc:
            raise Http404() from exc

    urlpatterns.append(path("media/<path:name>", public_image))
