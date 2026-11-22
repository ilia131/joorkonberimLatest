import json
from datetime import timedelta

import jdatetime
from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.categories.models import TourCategory
from apps.destinations.models import Destination
from apps.tours.models import Tour

CATEGORY_TITLES = {
    "nature": "طبیعت‌گردی", "culture": "تاریخ و فرهنگ", "family": "خانوادگی",
    "nowruz": "نوروز", "installment": "سفر اقساطی", "surprise": "سورپرایز",
    "free": "پیاده‌روی رایگان", "vip": "ویژه و اختصاصی",
}

class Command(BaseCommand):
    help = "Import original catalog rows once, without overwriting edits."

    def add_arguments(self, parser):
        parser.add_argument("--publish-samples", action="store_true")

    @transaction.atomic
    def handle(self, *args, **options):
        data = json.loads((settings.BASE_DIR / "catalog.json").read_text())
        destinations = {}
        for item in data["destinations"]:
            destinations[item["id"]], _ = Destination.objects.get_or_create(slug=item["id"], defaults={
                "name": item["name"], "description": item["description"], "catalog_fields": item,
            })
        for item in data["tours"]:
            destination_slug = item["destination"]
            if destination_slug not in destinations:
                destinations[destination_slug], _ = Destination.objects.get_or_create(
                    slug=destination_slug, defaults={"name": item["destination_name"], "is_active": False},
                )
            categories = [
                TourCategory.objects.get_or_create(slug=slug, defaults={"title": CATEGORY_TITLES.get(slug, slug)})[0]
                for slug in (item["categories"] or ["general"])
            ]
            start = jdatetime.date(*map(int, item["date"].split("/"))).togregorian()
            tour, created = Tour.objects.get_or_create(slug=item["id"], defaults={
                "title": item["title"], "description": item["description"], "short_description": item["subtitle"],
                "origin": item["departure"], "start_date": start, "end_date": start + timedelta(days=item["days"] - 1),
                "original_price": item["price"], "capacity": item["capacity"], "available_capacity": item["capacity"],
                "destination": destinations[item["destination"]], "category": categories[0],
                "included_services": item["includes"], "excluded_services": item["excludes"],
                "is_published": options["publish_samples"] or not item.get("sample"), "catalog_fields": item,
            })
            if created:
                tour.extra_categories.set(categories[1:])
