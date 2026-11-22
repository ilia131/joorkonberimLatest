from django.db import models

from django.core.validators import MinValueValidator, MaxValueValidator

class Review(models.Model):
    user = models.ForeignKey("accounts.CustomUser", on_delete=models.CASCADE)
    tour = models.ForeignKey("tours.Tour", on_delete=models.CASCADE)
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    comment = models.TextField()
    is_approved = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=models.Q(rating__range=(1,5)), name="review_rating_range"),
            models.UniqueConstraint(fields=("user","tour"), name="one_review_per_tour"),
        ]
