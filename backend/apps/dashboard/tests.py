from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from io import BytesIO
from tempfile import TemporaryDirectory
from threading import Barrier

from PIL import Image
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.db import close_old_connections, connections
from django.test import TransactionTestCase
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.test import APIClient, APITestCase

from apps.accounts.models import CustomUser
from apps.audit.models import AuditLog
from apps.categories.models import TourCategory
from apps.destinations.models import Destination
from apps.discounts.models import Discount
from apps.content.models import Banner
from apps.payments.models import Payment, PaymentSettings
from apps.reservations.models import Reservation
from apps.reservations.services import reserve
from apps.tours.models import Tour

PASSWORD = "Changing-River_42!"
PASSENGER = {
    "first_name": "Test", "last_name": "Traveler", "national_id": "0123456789",
    "birth_date": "1990-05-15",
}

def tour(slug="test-trip", capacity=1, published=True):
    category, _ = TourCategory.objects.get_or_create(slug="culture", defaults={"title": "Culture"})
    destination, _ = Destination.objects.get_or_create(slug="yazd", defaults={"name": "Yazd"})
    date = timezone.localdate() + timedelta(days=30)
    return Tour.objects.create(slug=slug, title=slug, capacity=capacity, available_capacity=capacity,
                               start_date=date, end_date=date, original_price=123_000,
                               is_published=published, category=category, destination=destination)

def receipt():
    buffer = BytesIO()
    Image.new("RGB", (10, 10), "white").save(buffer, "PNG")
    return SimpleUploadedFile("transfer.png", buffer.getvalue(), content_type="image/png")

class AuthTests(APITestCase):
    def test_cookie_login_registration_refresh_and_logout(self):
        client = APIClient(enforce_csrf_checks=True)
        body = {"phone_number": "۰۹۱۲۰۰۰۰۰۰۱", "first_name": "Test", "last_name": "Traveler",
                "password": PASSWORD, "password_confirmation": PASSWORD}
        self.assertEqual(client.post("/api/v1/auth/register/", body).status_code, 403)
        csrf = client.get("/api/v1/auth/csrf/").data["csrfToken"]
        header = {"HTTP_X_CSRFTOKEN": csrf}
        result = client.post("/api/v1/auth/register/", body, **header)
        self.assertEqual(result.status_code, 201, result.data)
        self.assertTrue(result.cookies["jb_access"]["httponly"])
        self.assertEqual(client.get("/api/v1/auth/me/").data["phone_number"], "09120000001")
        self.assertEqual(client.post("/api/v1/auth/register/", body, **header).status_code, 400)
        old_refresh = client.cookies["jb_refresh"].value
        self.assertEqual(client.post("/api/v1/auth/refresh/", **header).status_code, 200)
        self.assertNotEqual(client.cookies["jb_refresh"].value, old_refresh)
        self.assertEqual(client.post("/api/v1/auth/logout/", **header).status_code, 200)
        self.assertEqual(client.get("/api/v1/auth/me/").status_code, 401)
        self.assertEqual(client.post("/api/v1/auth/login/", {**body, "password": "incorrect"}, **header).status_code, 401)
        self.assertEqual(client.post("/api/v1/auth/login/", body, **header).status_code, 200)
        self.assertNotEqual(CustomUser.objects.get().password, PASSWORD)

class BookingPaymentTests(APITestCase):
    def setUp(self):
        self.user = CustomUser.objects.create_user("09120000001", PASSWORD)
        self.other = CustomUser.objects.create_user("09120000002", PASSWORD)
        self.admin = CustomUser.objects.create_superuser("09120000003", PASSWORD)
        self.staff = CustomUser.objects.create_user("09120000004", PASSWORD, is_staff=True)
        self.tour = tour()
        self.client.force_authenticate(self.user)
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.storage = Payment._meta.get_field("receipt_image").storage
        original_location = self.storage._location
        self.storage._location = directory.name
        self.storage.__dict__.pop("location", None)
        self.storage.__dict__.pop("base_location", None)
        def restore_location():
            self.storage._location = original_location
            self.storage.__dict__.pop("location", None)
            self.storage.__dict__.pop("base_location", None)
        self.addCleanup(restore_location)

    def book(self, discount_code=""):
        return self.client.post("/api/v1/reservations/", {
            "tour": self.tour.slug, "contact_phone": self.user.phone_number,
            "passengers": [PASSENGER], "total_price": 1, "discount_code": discount_code,
        }, format="json")

    def submit(self, pk, file=None):
        return self.client.post("/api/v1/payments/submit-receipt/", {
            "reservation": pk, "receipt_image": file or receipt(), "tracking_code": "TRANSFER-1",
        }, format="multipart")

    def test_catalog_permissions_filters_and_tour_creation(self):
        tour("unpublished", published=False)
        rows = self.client.get("/api/v1/tours/?category=culture&min_price=100000").data
        self.assertEqual(rows["count"], 1)
        self.assertEqual(self.client.get("/api/v1/tours/unpublished/").status_code, 404)
        self.client.force_authenticate(self.admin)
        date = (timezone.localdate() + timedelta(days=55)).isoformat()
        created = self.client.post("/api/v1/admin/tours/", {
            "title": "New tour", "slug": "new-tour", "start_date": date, "end_date": date, "capacity": 10,
            "category": self.tour.category_id, "destination": self.tour.destination_id, "original_price": 9000,
        }, format="json")
        self.assertEqual(created.status_code, 201, created.data)
        self.assertEqual(self.client.get("/api/tours/new-tour").status_code, 404)
        updated = self.client.patch(f"/api/v1/admin/tours/{created.data['id']}/", {"is_published": True}, format="json")
        self.assertEqual(updated.status_code, 200, updated.data)
        self.assertEqual(self.client.get("/api/tours/new-tour").data["capacity"], 10)

    def test_discount_limits_and_payment_snapshot(self):
        self.tour.capacity = self.tour.available_capacity = 4
        self.tour.save()
        today = timezone.localdate()
        discount = Discount.objects.create(code="SAVE20", percentage=20, start_date=today,
                                           end_date=today, usage_limit=2, per_user_limit=1,
                                           minimum_amount=123_001)
        self.assertEqual(self.book("save20").status_code, 400)
        discount.minimum_amount = 0
        discount.save()
        booking = self.book("save20")
        self.assertEqual(booking.status_code, 201, booking.data)
        self.assertEqual(booking.data["subtotal"], 123_000)
        self.assertEqual(booking.data["discount_amount"], 24_600)
        self.assertEqual(booking.data["total_price"], 98_400)
        self.assertEqual(self.book("SAVE20").status_code, 400)
        self.client.force_authenticate(self.other)
        other_booking = self.book("SAVE20")
        self.assertEqual(other_booking.status_code, 201, other_booking.data)
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.book("SAVE20").status_code, 400)
        self.client.force_authenticate(self.user)
        discount.is_active = False
        discount.save()
        submitted = self.submit(booking.data["id"])
        self.assertEqual(submitted.status_code, 201, submitted.data)
        self.client.force_authenticate(self.admin)
        decision = self.client.post(f"/api/v1/admin/payments/{submitted.data['id']}/approve/", {})
        self.assertEqual(decision.status_code, 200, decision.data)
        self.assertEqual(decision.data["amount"], 98_400)

    def test_fixed_discount_is_capped_and_expired_codes_fail(self):
        today = timezone.localdate()
        Discount.objects.create(code="EXPIRED", fixed_amount=1, start_date=today - timedelta(days=2),
                                end_date=today - timedelta(days=1), usage_limit=1)
        self.assertEqual(self.book("EXPIRED").status_code, 400)
        Discount.objects.create(code="FIXED", fixed_amount=150_000, start_date=today,
                                end_date=today, usage_limit=1)
        result = self.book("FIXED")
        self.assertEqual(result.status_code, 201, result.data)
        self.assertEqual(result.data["total_price"], 0)
        self.assertEqual(result.data["discount_amount"], 123_000)
        pk = result.data["id"]
        self.assertEqual(self.submit(pk).status_code, 400)
        pending = self.client.post("/api/v1/payments/submit-receipt/", {"reservation": pk}, format="multipart")
        self.assertEqual(pending.status_code, 201, pending.data)
        self.assertIsNone(pending.data["receipt_url"])
        self.assertEqual(pending.data["payment_method"], "NO_TRANSFER")
        self.client.force_authenticate(self.admin)
        approved = self.client.post(f"/api/v1/admin/payments/{pending.data['id']}/approve/", {})
        self.assertEqual(approved.status_code, 200, approved.data)
        self.assertEqual(Reservation.objects.get(pk=pk).reservation_status, "CONFIRMED")

    def test_expiry_and_owner_isolation(self):
        created = self.book()
        self.assertEqual(created.status_code, 201, created.data)
        pk = created.data["id"]
        self.assertEqual(created.data["total_price"], self.tour.price)
        self.assertEqual(self.book().status_code, 400)
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(f"/api/v1/reservations/{pk}/").status_code, 404)
        self.assertEqual(self.submit(pk).status_code, 404)
        Reservation.objects.filter(pk=pk).update(expires_at=timezone.now() - timedelta(seconds=1))
        call_command("expire_reservations")
        call_command("expire_reservations")
        self.tour.refresh_from_db()
        self.assertEqual(self.tour.available_capacity, 1)
        self.assertEqual(Reservation.objects.get(pk=pk).reservation_status, "EXPIRED")

    def test_manual_approval_rejection_resubmission_and_change_date(self):
        PaymentSettings.objects.create(card_number="0000000000000000", account_holder="Fixture", bank_name="Fixture")
        self.assertEqual(self.client.get("/api/v1/payments/bank-info/").status_code, 200)
        created = self.book()
        self.assertEqual(created.status_code, 201, created.data)
        reservation = created.data["id"]
        invalid = SimpleUploadedFile("bad.png", b"invalid", content_type="image/png")
        self.assertEqual(self.submit(reservation, invalid).status_code, 400)
        submitted = self.submit(reservation)
        self.assertEqual(submitted.status_code, 201, submitted.data)
        pk = submitted.data["id"]
        base = f"/api/v1/admin/payments/{pk}/"
        self.assertEqual(self.client.post(base + "approve/", {}).status_code, 403)
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(submitted.data["receipt_url"]).status_code, 404)
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.get("/api/v1/admin/payments/").status_code, 403)
        self.assertEqual(self.client.post(base + "approve/", {}).status_code, 403)
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.get(submitted.data["receipt_url"]).status_code, 200)
        self.assertEqual(self.client.get("/api/v1/admin/overview/").data["revenue"], 0)
        self.assertEqual(self.client.post(base + "reject/", {}).status_code, 400)
        rejected = self.client.post(base + "reject/", {"note": "Unreadable", "internal_note": "Staff only"})
        self.assertEqual(rejected.status_code, 200, rejected.data)
        self.client.force_authenticate(self.user)
        details = self.client.get(f"/api/v1/payments/{pk}/").data
        self.assertEqual(details["admin_note"], "Unreadable")
        self.assertNotIn("internal_note", details)
        resubmit = self.client.post(f"/api/v1/payments/{pk}/resubmit-receipt/", {
            "receipt_image": receipt(), "tracking_code": "TRANSFER-2",
        }, format="multipart")
        self.assertEqual(resubmit.status_code, 200, resubmit.data)
        self.client.force_authenticate(self.admin)
        approved = self.client.post(base + "approve/", {})
        self.assertEqual(approved.status_code, 200, approved.data)
        self.assertEqual(self.client.post(base + "approve/", {}).status_code, 400)
        self.tour.refresh_from_db()
        self.assertEqual(self.tour.available_capacity, 0)
        self.assertEqual(self.client.get("/api/v1/admin/overview/").data["revenue"], self.tour.price)
        self.assertTrue(AuditLog.objects.filter(action="payment.approved", actor=self.admin).exists())
        replacement = tour("replacement", 2)
        self.client.force_authenticate(self.user)
        change = self.client.post(f"/api/v1/reservations/{reservation}/change-date/", {"new_tour": replacement.slug})
        self.assertEqual(change.status_code, 201, change.data)
        self.client.force_authenticate(self.admin)
        result = self.client.post(f"/api/v1/admin/change-requests/{change.data['id']}/approve/", {})
        self.assertEqual(result.status_code, 200, result.data)
        self.tour.refresh_from_db()
        replacement.refresh_from_db()
        self.assertEqual(self.tour.available_capacity, 1)
        self.assertEqual(replacement.available_capacity, 1)
        self.assertEqual(Reservation.objects.get(pk=reservation).tour_id, replacement.pk)

class ConcurrentCapacityTests(TransactionTestCase):
    def test_only_one_worker_can_hold_the_last_seat(self):
        trip = tour()
        users = [CustomUser.objects.create_user(phone, PASSWORD) for phone in ("09120000001", "09120000002")]
        ready = Barrier(2)

        def attempt(user):
            close_old_connections()
            try:
                ready.wait(timeout=5)
                reserve(user, trip.slug, [PASSENGER], user.phone_number)
                return "reserved"
            except ValidationError:
                return "full"
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as executor:
            self.assertCountEqual(executor.map(attempt, users), ["reserved", "full"])
        trip.refresh_from_db()
        self.assertEqual(trip.available_capacity, 0)
        self.assertEqual(Reservation.objects.count(), 1)

class CatalogImportTests(APITestCase):
    def test_original_catalog_import_is_idempotent(self):
        call_command("import_catalog", publish_samples=True)
        amount = Tour.objects.count()
        self.assertGreater(amount, 1)
        self.assertTrue(Tour.objects.get(slug="yazd-slow").is_published)
        Tour.objects.filter(slug="yazd-slow").update(title="Manager edit")
        call_command("import_catalog")
        self.assertEqual(Tour.objects.count(), amount)
        self.assertEqual(Tour.objects.get(slug="yazd-slow").title, "Manager edit")


class BannerTests(APITestCase):
    def test_publication_window_and_order(self):
        now = timezone.now()
        Banner.objects.create(title="First", image="banners/first.png", ordering=0,
                              starts_at=now - timedelta(hours=1))
        Banner.objects.create(title="Second", image="banners/second.png", ordering=2,
                              ends_at=now + timedelta(hours=1))
        Banner.objects.create(title="Hidden", image="banners/hidden.png", is_active=False)
        Banner.objects.create(title="Future", image="banners/future.png", starts_at=now + timedelta(hours=1))
        Banner.objects.create(title="Expired", image="banners/expired.png", ends_at=now - timedelta(hours=1))
        result = self.client.get("/api/v1/content/banners/")
        self.assertEqual(result.status_code, 200, result.data)
        self.assertEqual([entry["title"] for entry in result.data], ["First", "Second"])
        self.assertEqual(result.data[0]["image"], "/media/banners/first.png")


class ReservationErrorTests(APITestCase):
    def test_validation_auth_capacity_and_idempotency(self):
        from uuid import uuid4

        from rest_framework_simplejwt.tokens import AccessToken

        trip = tour()
        user = CustomUser.objects.create_user("09120000011", PASSWORD)
        endpoint = "/api/v1/reservations/"
        data = {"tour": trip.slug, "contact_phone": user.phone_number, "passengers": [PASSENGER]}
        self.assertEqual(self.client.post(endpoint, data, format="json").status_code, 401)
        csrf_client = APIClient(enforce_csrf_checks=True)
        csrf_client.cookies["jb_access"] = str(AccessToken.for_user(user))
        self.assertEqual(csrf_client.post(endpoint, data, format="json").status_code, 403)
        self.client.force_authenticate(user)
        self.assertEqual(self.client.post(endpoint, {}, format="json").status_code, 400)
        for birth_date in ("2050-01-01", "invalid"):
            invalid = {**data, "passengers": [{**PASSENGER, "birth_date": birth_date}]}
            response = self.client.post(endpoint, invalid, format="json")
            self.assertEqual(response.status_code, 400)
            self.assertIn("birth_date", response.data["passengers"][0])
        self.assertIn("contact_phone", self.client.post(endpoint, {**data, "contact_phone": "x"}, format="json").data)
        self.assertIn("دسترس نیست", str(self.client.post(endpoint, {**data, "tour": "missing"}, format="json").data))
        many = [dict(PASSENGER, national_id=f"{i:010}") for i in range(101)]
        self.assertEqual(self.client.post(endpoint, {**data, "passengers": many}, format="json").status_code, 400)
        request = {**data, "request_id": str(uuid4())}
        created = self.client.post(endpoint, request, format="json")
        retried = self.client.post(endpoint, request, format="json")
        self.assertEqual(created.status_code, 201, created.data)
        self.assertEqual(retried.data["id"], created.data["id"])
        self.assertEqual(created.data["reservation_status"], "PENDING_PAYMENT")
        self.assertEqual(Reservation.objects.filter(tour=trip).count(), 1)
        self.assertIn("ظرفیت این تور تکمیل شده است", str(self.client.post(endpoint, data, format="json").data))
