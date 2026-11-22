from django.db import models

class Reservation(models.Model):
    class Status(models.TextChoices):
        PENDING_PAYMENT = "PENDING_PAYMENT"
        PENDING_REVIEW = "PENDING_REVIEW"
        CONFIRMED = "CONFIRMED"
        PAYMENT_REJECTED = "PAYMENT_REJECTED"
        CANCELLED = "CANCELLED"
        COMPLETED = "COMPLETED"
        EXPIRED = "EXPIRED"

    user = models.ForeignKey("accounts.CustomUser", on_delete=models.PROTECT)
    tour = models.ForeignKey("tours.Tour", on_delete=models.PROTECT, related_name="reservations")
    reservation_code = models.CharField(max_length=35, unique=True)
    passenger_count = models.PositiveIntegerField()
    subtotal = models.PositiveBigIntegerField(null=True, blank=True)
    discount = models.ForeignKey("discounts.Discount", null=True, blank=True, on_delete=models.PROTECT, related_name="reservations")
    discount_code = models.CharField(max_length=32, blank=True)
    discount_amount = models.PositiveBigIntegerField(default=0)
    total_price = models.PositiveBigIntegerField()
    reservation_status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING_PAYMENT, db_index=True)
    payment_status = models.CharField(max_length=12, blank=True, choices=[(s,s) for s in ("PENDING","APPROVED","REJECTED")])
    contact_phone = models.CharField(max_length=11)
    description = models.TextField(blank=True)
    expires_at = models.DateTimeField(db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        permissions = [("manage_reservation", "Can manage reservation status and date changes")]
        constraints = [
            models.CheckConstraint(condition=models.Q(passenger_count__gt=0), name="reservation_has_passengers"),
            models.CheckConstraint(condition=models.Q(subtotal__isnull=True, discount__isnull=True, discount_amount=0)
                                   | models.Q(subtotal=models.F("total_price") + models.F("discount_amount")),
                                   name="reservation_price_breakdown"),
        ]
        ordering = ("-created_at", "-pk")

class ReservationPassenger(models.Model):
    reservation = models.ForeignKey(Reservation, on_delete=models.CASCADE, related_name="passengers")
    first_name = models.CharField(max_length=150)
    last_name = models.CharField(max_length=150)
    national_id = models.CharField(max_length=10)
    birth_date = models.DateField()
    passenger_type = models.CharField(max_length=10, choices=[("adult","adult"),("child","child"),("infant","infant")], default="adult")

    class Meta:
        constraints = [models.UniqueConstraint(fields=("reservation", "national_id"), name="unique_reservation_passenger")]

class ReservationChangeRequest(models.Model):
    reservation = models.ForeignKey(Reservation, on_delete=models.PROTECT, related_name="change_requests")
    old_tour = models.ForeignKey("tours.Tour", on_delete=models.PROTECT, related_name="+")
    new_tour = models.ForeignKey("tours.Tour", on_delete=models.PROTECT, related_name="+")
    requested_start_date = models.DateField()
    requested_end_date = models.DateField()
    status = models.CharField(max_length=10, default="PENDING", choices=[(s,s) for s in ("PENDING","APPROVED","REJECTED")])
    admin_note = models.TextField(blank=True)
    reviewed_by = models.ForeignKey("accounts.CustomUser", on_delete=models.PROTECT, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=("reservation",), condition=models.Q(status="PENDING"), name="one_pending_date_change")]
