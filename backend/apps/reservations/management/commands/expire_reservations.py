from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.reservations.models import Reservation
from apps.reservations.services import EXPIRABLE, expire_tour

class Command(BaseCommand):
    help = "Release capacity held by expired reservations."

    def handle(self, *args, **options):
        tours = Reservation.objects.filter(
            reservation_status__in=EXPIRABLE, expires_at__lte=timezone.now(),
        ).order_by("tour_id").values_list("tour_id", flat=True).distinct()
        for tour_id in list(tours):
            expire_tour(tour_id)
