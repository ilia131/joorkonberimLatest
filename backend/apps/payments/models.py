from django.db import models

from pathlib import Path
from uuid import uuid4
from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.core.validators import RegexValidator
from django.utils.deconstruct import deconstructible

@deconstructible
class PrivateStorage(FileSystemStorage):
    def __init__(self):
        super().__init__(location=settings.PRIVATE_MEDIA_ROOT)

    def url(self, name):
        raise ValueError("Private receipt")

def receipt_path(instance, filename):
    return f"receipts/{uuid4().hex}{Path(filename).suffix.lower()}"

class Payment(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING"
        APPROVED = "APPROVED"
        REJECTED = "REJECTED"

    reservation = models.OneToOneField("reservations.Reservation", on_delete=models.PROTECT, related_name="payment")
    user = models.ForeignKey("accounts.CustomUser", on_delete=models.PROTECT)
    amount = models.PositiveBigIntegerField()
    payment_method = models.CharField(max_length=20, default="CARD_TRANSFER", editable=False)
    receipt_image = models.FileField(upload_to=receipt_path, storage=PrivateStorage(), max_length=200, blank=True)
    tracking_code = models.CharField(max_length=64)
    payer_card_number = models.CharField(max_length=4, blank=True)
    payment_status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING, db_index=True)
    admin_note = models.TextField(blank=True)
    internal_note = models.TextField(blank=True)
    reviewed_by = models.ForeignKey("accounts.CustomUser", on_delete=models.PROTECT, related_name="reviewed_payments", null=True, blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        permissions = [("review_payment", "Can approve and reject payments")]

class PaymentSettings(models.Model):
    card_number = models.CharField(max_length=16, validators=[RegexValidator(r"^[0-9]{16}$")])
    account_holder = models.CharField(max_length=150)
    bank_name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=("is_active",), condition=models.Q(is_active=True), name="one_active_bank_card")]
