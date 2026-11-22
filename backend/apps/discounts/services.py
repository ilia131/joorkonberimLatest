from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import Discount


def apply_discount(code, user, subtotal):
    today = timezone.localdate()
    discount = Discount.objects.select_for_update().filter(code__iexact=code.strip()).first()
    if not discount or not discount.is_active or not discount.start_date <= today <= discount.end_date:
        raise ValidationError({"discount_code": "کد تخفیف معتبر نیست."})
    if subtotal < discount.minimum_amount:
        raise ValidationError({"discount_code": "مبلغ رزرو کمتر از حداقل این تخفیف است."})
    held = discount.reservations.filter(
        Q(payment_status="APPROVED")
        | Q(reservation_status__in=["PENDING_REVIEW", "CONFIRMED", "COMPLETED"])
        | Q(reservation_status__in=["PENDING_PAYMENT", "PAYMENT_REJECTED"], expires_at__gt=timezone.now())
    )
    if held.count() >= discount.usage_limit:
        raise ValidationError({"discount_code": "ظرفیت استفاده از کد تکمیل شده است."})
    if discount.per_user_limit is not None and held.filter(user=user).count() >= discount.per_user_limit:
        raise ValidationError({"discount_code": "سقف استفاده شما از این کد تکمیل شده است."})
    amount = subtotal * discount.percentage // 100 if discount.percentage is not None else discount.fixed_amount
    return discount, min(subtotal, amount)
