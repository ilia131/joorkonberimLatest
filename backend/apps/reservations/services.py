from datetime import timedelta
from uuid import NAMESPACE_URL, uuid4, uuid5

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from apps.audit.models import AuditLog
from apps.discounts.services import apply_discount
from apps.notifications.models import Notification
from apps.reservations.models import Reservation, ReservationChangeRequest, ReservationPassenger
from apps.tours.models import Tour

Status = Reservation.Status
EXPIRABLE = (Status.PENDING_PAYMENT, Status.PAYMENT_REJECTED)

def record(actor, action, target, note="", **metadata):
    AuditLog.objects.create(actor=actor, action=action, target_type=target._meta.label,
                            target_id=str(target.pk), description=note, metadata=metadata)

def notify(reservation, title, message):
    Notification.objects.create(user=reservation.user, title=title,
                                message=f"{reservation.reservation_code} · {message}")

def expire_locked(tour):
    rows = Reservation.objects.select_for_update().filter(
        tour=tour, reservation_status__in=EXPIRABLE, expires_at__lte=timezone.now()
    )
    for reservation in rows:
        reservation.reservation_status = Status.EXPIRED
        reservation.save(update_fields=["reservation_status", "updated_at"])
        tour.available_capacity += reservation.passenger_count
        record(None, "reservation.expired", reservation)
    tour.save(update_fields=["available_capacity"])

@transaction.atomic
def expire_tour(tour_id):
    expire_locked(Tour.objects.select_for_update().get(pk=tour_id))

def lock_reservation(queryset, pk):
    tour_id = get_object_or_404(queryset.values_list("tour_id", flat=True), pk=pk)
    tour = Tour.objects.select_for_update().get(pk=tour_id)
    reservation = get_object_or_404(queryset.select_for_update(), pk=pk)
    if reservation.tour_id != tour.pk:
        raise ValidationError("رزرو تغییر کرده است. دوباره تلاش کنید.")
    return tour, reservation

@transaction.atomic
def reserve(user, slug, passengers, contact_phone, description="", discount_code="", request_id=None):
    tour = Tour.objects.select_for_update().filter(slug=slug).first()
    if tour is None:
        raise NotFound("این تور برای رزرو در دسترس نیست.")
    code = f"JT-{(uuid5(NAMESPACE_URL, f'joorkon:{user.pk}:{tour.pk}:{request_id}') if request_id else uuid4()).hex.upper()}"
    if request_id:
        existing = Reservation.objects.filter(reservation_code=code, user=user).first()
        if existing:
            return existing
    if not tour.is_published:
        raise NotFound("این تور برای رزرو در دسترس نیست.")
    if tour.start_date < timezone.localdate():
        raise ValidationError({"tour": "این تور برای رزرو در دسترس نیست."})
    expire_locked(tour)
    count = len(passengers)
    if not 0 < count <= 100:
        raise ValidationError({"passengers": "در هر رزرو می‌توانید حداکثر ۱۰۰ مسافر ثبت کنید."})
    if not tour.available_capacity:
        raise ValidationError({"passengers": "ظرفیت این تور تکمیل شده است."})
    if count > tour.available_capacity:
        raise ValidationError({"passengers": "ظرفیت باقی‌مانده برای تعداد مسافران کافی نیست."})
    subtotal = count * tour.price
    discount, discount_amount = apply_discount(discount_code, user, subtotal) if discount_code else (None, 0)
    reservation = Reservation.objects.create(
        user=user, tour=tour, passenger_count=count, subtotal=subtotal,
        discount=discount, discount_code=discount.code if discount else "", discount_amount=discount_amount,
        total_price=subtotal - discount_amount,
        contact_phone=contact_phone, description=description, reservation_code=code,
        expires_at=timezone.now() + timedelta(minutes=30),
    )
    ReservationPassenger.objects.bulk_create(
        [ReservationPassenger(reservation=reservation, **passenger) for passenger in passengers]
    )
    tour.available_capacity -= count
    tour.save(update_fields=["available_capacity"])
    return reservation

@transaction.atomic
def request_change(queryset, pk, new_tour):
    _, reservation = lock_reservation(queryset, pk)
    if reservation.reservation_status != Status.CONFIRMED:
        raise ValidationError("تنها رزرو قطعی قابل تغییر است.")
    if new_tour.pk == reservation.tour_id or not new_tour.is_published or new_tour.start_date < timezone.localdate():
        raise ValidationError("سفر جایگزین معتبر نیست.")
    if new_tour.available_capacity < reservation.passenger_count:
        raise ValidationError("ظرفیت سفر جایگزین کافی نیست.")
    if reservation.change_requests.filter(status="PENDING").exists():
        raise ValidationError("درخواست در حال بررسی است.")
    return reservation.change_requests.create(
        old_tour_id=reservation.tour_id, new_tour=new_tour,
        requested_start_date=new_tour.start_date, requested_end_date=new_tour.end_date,
    )

@transaction.atomic
def review_change(pk, actor, approved, note):
    change = get_object_or_404(ReservationChangeRequest, pk=pk)
    tours = {
        tour.pk: tour for tour in Tour.objects.select_for_update().filter(
            pk__in=(change.old_tour_id, change.new_tour_id)).order_by("pk")
    }
    reservation = Reservation.objects.select_for_update().get(pk=change.reservation_id)
    change = ReservationChangeRequest.objects.select_for_update().get(pk=pk)
    if change.status != "PENDING":
        raise ValidationError("درخواست قبلاً بررسی شده است.")
    if approved:
        old, new = tours[change.old_tour_id], tours[change.new_tour_id]
        expire_locked(new)
        if (reservation.tour_id != old.pk or reservation.reservation_status != Status.CONFIRMED
                or not new.is_published or new.available_capacity < reservation.passenger_count
                or new.start_date < timezone.localdate()
                or (new.start_date, new.end_date) != (change.requested_start_date, change.requested_end_date)):
            raise ValidationError("رزرو یا ظرفیت سفر جایگزین معتبر نیست.")
        old.available_capacity += reservation.passenger_count
        new.available_capacity -= reservation.passenger_count
        old.save(update_fields=["available_capacity"])
        new.save(update_fields=["available_capacity"])
        reservation.tour = new
        reservation.save(update_fields=["tour", "updated_at"])
    change.status = "APPROVED" if approved else "REJECTED"
    change.admin_note, change.reviewed_by, change.reviewed_at = note, actor, timezone.now()
    change.save()
    notify(reservation, "تغییر تاریخ رزرو", "درخواست بررسی شد.")
    record(actor, f"date_change.{change.status.lower()}", change, note)
    return change

@transaction.atomic
def cancel(pk, actor, note):
    from django.core.exceptions import PermissionDenied
    from apps.payments.models import Payment

    if not actor.is_staff or not actor.has_perm("reservations.manage_reservation"):
        raise PermissionDenied
    if not note.strip():
        raise ValidationError("ثبت دلیل لغو الزامی است.")
    tour, reservation = lock_reservation(Reservation.objects.all(), pk)
    if reservation.reservation_status not in (
        Status.PENDING_PAYMENT, Status.PENDING_REVIEW, Status.PAYMENT_REJECTED, Status.CONFIRMED
    ):
        raise ValidationError("این رزرو قابل لغو نیست.")
    pending = Payment.objects.select_for_update().filter(reservation=reservation, payment_status=Payment.Status.PENDING).first()
    if pending:
        pending.payment_status = Payment.Status.REJECTED
        pending.admin_note, pending.reviewed_by, pending.reviewed_at = note, actor, timezone.now()
        pending.save(update_fields=["payment_status", "admin_note", "reviewed_by", "reviewed_at", "updated_at"])
        reservation.payment_status = Payment.Status.REJECTED
        record(actor, "payment.rejected", pending, note)
    reservation.change_requests.filter(status="PENDING").update(
        status="REJECTED", admin_note=note, reviewed_by=actor, reviewed_at=timezone.now(),
    )
    reservation.reservation_status = Status.CANCELLED
    reservation.save(update_fields=["reservation_status", "payment_status", "updated_at"])
    tour.available_capacity += reservation.passenger_count
    tour.save(update_fields=["available_capacity"])
    record(actor, "reservation.cancelled", reservation, note)
    notify(reservation, "رزرو لغو شد", note)
    return reservation
