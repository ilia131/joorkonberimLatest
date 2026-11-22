from django.db import models

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db.models.functions import Lower

class Discount(models.Model):
    code = models.CharField(max_length=32, unique=True)
    percentage = models.PositiveSmallIntegerField(null=True, blank=True, validators=[MaxValueValidator(100)])
    fixed_amount = models.PositiveBigIntegerField(null=True, blank=True)
    start_date = models.DateField()
    end_date = models.DateField()
    usage_limit = models.PositiveIntegerField()
    minimum_amount = models.PositiveBigIntegerField(default=0)
    per_user_limit = models.PositiveIntegerField(null=True, blank=True, validators=[MinValueValidator(1)])
    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(Lower("code"), name="discount_unique_case_insensitive"),
            models.CheckConstraint(condition=models.Q(end_date__gte=models.F("start_date")), name="discount_date_order"),
            models.CheckConstraint(condition=models.Q(percentage__range=(1,100), fixed_amount__isnull=True) | models.Q(percentage__isnull=True, fixed_amount__gt=0), name="discount_valid_amount"),
        ]
