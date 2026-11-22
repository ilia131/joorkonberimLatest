from django.db import models

class Favorite(models.Model):
    user = models.ForeignKey("accounts.CustomUser", on_delete=models.CASCADE)
    tour = models.ForeignKey("tours.Tour", on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=("user","tour"), name="unique_favorite")]
