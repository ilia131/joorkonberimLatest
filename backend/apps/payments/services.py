from datetime import timedelta

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.payments.models import Payment
from apps.reservations.models import Reservation
from apps.reservations.services import Status, lock_reservation, notify, record

@transaction.atomic
def submit(user, reservation_id, fields, payment_id=None):
    _, reservation = lock_reservation(Reservation.objects.filter(user=user), reservation_id)
    expected = Status.PAYMENT_REJECTED if payment_id else Status.PENDING_PAYMENT
    if reservation.reservation_status != expected or reservation.expires_at <= timezone.now():
        raise ValidationError("امکان ارسال رسید برای این رزرو وجود ندارد.")
    if fields.pop("amount", reservation.total_price) != reservation.total_price:
        raise ValidationError("مبلغ رسید باید برابر مبلغ رزرو باشد.")
    if reservation.total_price:
        if not fields.get("receipt_image") or not fields.get("tracking_code"):
            raise ValidationError("تصویر رسید و شماره پیگیری الزامی است.")
    elif fields.get("receipt_image") or fields.get("tracking_code") or fields.get("payer_card_number"):
        raise ValidationError("برای رزرو بدون مبلغ، اطلاعات واریز ارسال نکنید.")
    else:
        fields["payment_method"] = "NO_TRANSFER"
    if payment_id:
        payment = get_object_or_404(Payment.objects.select_for_update(), pk=payment_id, reservation=reservation)
        old_name = payment.receipt_image.name
        for key, value in fields.items():
            setattr(payment, key, value)
        payment.payment_status = Payment.Status.PENDING
        payment.admin_note, payment.internal_note = "", ""
        payment.reviewed_by, payment.reviewed_at = None, None
        payment.save()
        storage = payment.receipt_image.storage
        if old_name:
            transaction.on_commit(lambda: storage.delete(old_name), robust=True)
    else:
        payment = Payment.objects.create(reservation=reservation, user=user, amount=reservation.total_price, **fields)
    reservation.reservation_status = Status.PENDING_REVIEW
    reservation.payment_status = Payment.Status.PENDING
    reservation.save(update_fields=["reservation_status", "payment_status", "updated_at"])
    record(user, "payment.resubmitted" if payment_id else "payment.submitted", payment)
    return payment

@transaction.atomic
def review(pk, actor, approved, note="", internal_note=""):
    from django.core.exceptions import PermissionDenied

    if not actor.is_staff or not actor.has_perm("payments.review_payment"):
        raise PermissionDenied
    payment_ref = get_object_or_404(Payment.objects.only("reservation_id"), pk=pk)
    tour, reservation = lock_reservation(Reservation.objects.all(), payment_ref.reservation_id)
    payment = Payment.objects.select_for_update().get(pk=pk)
    if payment.payment_status != Payment.Status.PENDING or reservation.reservation_status != Status.PENDING_REVIEW:
        raise ValidationError("پرداخت در صف بررسی نیست.")
    if approved and (
        payment.amount != reservation.total_price
        or (reservation.subtotal is not None and reservation.subtotal - reservation.discount_amount != payment.amount)
        or (payment.amount > 0 and (not payment.receipt_image or not payment.receipt_image.storage.exists(payment.receipt_image.name)))
        or tour.capacity - tour.available_capacity < reservation.passenger_count
        or tour.start_date < timezone.localdate()
    ):
        raise ValidationError("رسید، مبلغ، ظرفیت یا تاریخ رزرو معتبر نیست.")
    if not approved and not note.strip():
        raise ValidationError("ثبت دلیل رد الزامی است.")
    payment.payment_status = Payment.Status.APPROVED if approved else Payment.Status.REJECTED
    payment.reviewed_by, payment.reviewed_at = actor, timezone.now()
    payment.admin_note, payment.internal_note = note, internal_note
    payment.save()
    reservation.payment_status = payment.payment_status
    reservation.reservation_status = Status.CONFIRMED if approved else Status.PAYMENT_REJECTED
    if not approved:
        # Keep the existing hold for a 30-minute resubmission window.
        reservation.expires_at = timezone.now() + timedelta(minutes=30)
    reservation.save(update_fields=["reservation_status", "payment_status", "expires_at", "updated_at"])
    record(actor, f"payment.{payment.payment_status.lower()}", payment, note, internal_note=internal_note)
    notify(reservation, "نتیجه بررسی پرداخت", "رزرو شما قطعی شد." if approved else note)
    return payment
