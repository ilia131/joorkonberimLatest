import django_filters
import jdatetime
from django.db.models import Count, Q
from django.db.models.functions import Coalesce
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny

from apps.categories.models import TourCategory
from apps.destinations.models import Destination
from .models import Tour, TourImage

class ImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = TourImage
        fields = ("id", "image", "alt_text", "ordering")

class TourSerializer(serializers.ModelSerializer):
    price = serializers.IntegerField(read_only=True)
    images = ImageSerializer(many=True, read_only=True)

    class Meta:
        model = Tour
        exclude = ("catalog_fields",)

def image_path(field, fallback=""):
    return field.url if field else fallback

def legacy_tour(tour):
    return {
        "days": (tour.end_date - tour.start_date).days + 1,
        "nights": (tour.end_date - tour.start_date).days,
        "installment": False, "difficulty": "", "itinerary": [],
        **tour.catalog_fields,
        "id": tour.slug, "title": tour.title, "destination": tour.destination.slug,
        "destination_name": tour.destination.name, "description": tour.description,
        "subtitle": tour.short_description, "departure": tour.origin, "price": tour.price,
        "capacity": tour.available_capacity, "image": image_path(tour.main_image, tour.catalog_fields.get("image", "/images/road.webp")),
        "date": jdatetime.date.fromgregorian(date=tour.start_date).strftime("%Y/%m/%d"),
        "includes": tour.included_services, "excludes": tour.excluded_services,
        "categories": [tour.category.slug, *(category.slug for category in tour.extra_categories.all())],
    }

class TourFilter(django_filters.FilterSet):
    destination = django_filters.CharFilter(field_name="destination__slug")
    category = django_filters.CharFilter(method="filter_category")
    min_price = django_filters.NumberFilter(field_name="effective_price", lookup_expr="gte")
    max_price = django_filters.NumberFilter(field_name="effective_price", lookup_expr="lte")
    start_date = django_filters.DateFilter(field_name="start_date", lookup_expr="gte")
    end_date = django_filters.DateFilter(field_name="end_date", lookup_expr="lte")
    passengers = django_filters.NumberFilter(field_name="available_capacity", lookup_expr="gte")

    def filter_category(self, queryset, name, value):
        return queryset.filter(Q(category__slug=value) | Q(extra_categories__slug=value)).distinct()

    class Meta:
        model = Tour
        fields = ("tour_type", "is_featured")

def published_tours():
    return Tour.objects.filter(is_published=True).select_related("category", "destination").prefetch_related("images", "extra_categories").order_by("start_date", "pk")

class Tours(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    authentication_classes = []
    serializer_class = TourSerializer
    lookup_field = "slug"
    filterset_class = TourFilter
    search_fields = ("title", "description", "destination__name")
    ordering_fields = ("start_date", "effective_price", "created_at", "available_capacity")

    def get_queryset(self):
        return published_tours().annotate(effective_price=Coalesce("discounted_price", "original_price"))

    @action(detail=False)
    def featured(self, request):
        return self.subset(self.get_queryset().filter(is_featured=True))

    @action(detail=False)
    def popular(self, request):
        return self.subset(self.get_queryset().annotate(
            popularity=Count("reservations", filter=Q(reservations__reservation_status="CONFIRMED"))
        ).order_by("-popularity", "pk"))

    @action(detail=False, url_path="search")
    def search(self, request):
        return self.list(request)

    def subset(self, rows):
        page = self.paginate_queryset(self.filter_queryset(rows))
        return self.get_paginated_response(self.get_serializer(page, many=True).data)

class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = TourCategory
        fields = "__all__"

class DestinationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Destination
        exclude = ("catalog_fields",)

class Categories(generics.ListAPIView):
    queryset = TourCategory.objects.filter(is_active=True).order_by("title", "pk")
    serializer_class = CategorySerializer
    permission_classes = [AllowAny]
    authentication_classes = []

class Destinations(generics.ListAPIView):
    queryset = Destination.objects.filter(is_active=True).order_by("name", "pk")
    serializer_class = DestinationSerializer
    permission_classes = [AllowAny]
    authentication_classes = []
