from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.reservations.services import record
from .models import Tour

@transaction.atomic
def save_tour(tour, actor, save=None):
    previous = Tour.objects.select_for_update().get(pk=tour.pk) if tour.pk else None
    allocated = previous.capacity - previous.available_capacity if previous else 0
    if tour.capacity < allocated:
        raise ValidationError("ظرفیت نمی‌تواند کمتر از تعداد جای اختصاص‌یافته باشد.")
    tour.available_capacity = tour.capacity - allocated
    if save:
        save()
    else:
        tour.save()
    if previous and previous.capacity != tour.capacity:
        record(actor, "tour.capacity_changed", tour, before=previous.capacity, after=tour.capacity)
    return tour
