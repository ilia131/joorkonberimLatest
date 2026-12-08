from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, inline_serializer
import json

import jdatetime
from uuid import uuid4
from urllib.parse import urlencode

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Q, Sum
from django.shortcuts import get_object_or_404
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework import generics, serializers
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.accounts.api import phone_field
from apps.destinations.models import Destination
from apps.tours.api import TourFilter, legacy_tour, published_tours
from .models import Consultation, FAQ, GroupRequest

CATALOG = json.loads((settings.BASE_DIR / "catalog.json").read_text())

@extend_schema(exclude=True)
@api_view(["GET"])
@permission_classes([AllowAny])
@authentication_classes([])
def legacy_catalog(request, kind, slug=None):
    if kind == "tours":
        rows = published_tours()
        if slug:
            return Response(legacy_tour(get_object_or_404(rows, slug=slug)))
        params = request.query_params
        rows = rows.filter(start_date__gte=timezone.localdate()).annotate(
            effective_price=Coalesce("discounted_price", "original_price")
        )
        filters = params.copy()
        if "travelers" in params:
            filters["passengers"] = params["travelers"]
        filtered = TourFilter(filters, queryset=rows)
        if not filtered.is_valid():
            raise ValidationError(filtered.errors.get_json_data())
        rows = filtered.qs
        if query := params.get("q"):
            rows = rows.filter(Q(title__icontains=query) | Q(destination__name__icontains=query) | Q(short_description__icontains=query))
        if date := params.get("date"):
            try:
                start_date = jdatetime.date(*map(int, date.split("/"))).togregorian()
            except (ValueError, TypeError) as exc:
                raise ValidationError({"date": "تاریخ سفر معتبر نیست."}) from exc
            rows = rows.filter(start_date=start_date)
        sort = {"price-low": "effective_price", "price-high": "-effective_price", "date": "start_date"}
        if params.get("sort") in sort:
            rows = rows.order_by(sort[params["sort"]], "pk")
        if "page" in params:
            pager = PageNumberPagination()
            page = pager.paginate_queryset(rows, request)
            return pager.get_paginated_response([legacy_tour(row) for row in page])
        return Response([legacy_tour(row) for row in rows])
    if kind == "destinations":
        items = [{"tagline": "", "region": "", "attractions": [], "best_season": "", **row.catalog_fields, "id": row.slug, "name": row.name, "description": row.description,
                  "image": row.image.url if row.image else row.catalog_fields.get("image", "/images/road.webp")}
                 for row in Destination.objects.filter(is_active=True).order_by("pk")]
    else:
        items = CATALOG["articles"]
    if slug:
        for item in items:
            if item["id"] == slug:
                return Response(item)
        raise NotFound()
    return Response(items)

@extend_schema(responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([AllowAny])
@authentication_classes([])
def site_settings(request):
    return Response(json.loads((settings.BASE_DIR / "settings.json").read_text()))

@extend_schema(responses=inline_serializer("Health", {"status": serializers.CharField()}))
@api_view(["GET"])
@permission_classes([AllowAny])
@authentication_classes([])
def health(request):
    from django.db import connection

    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
    return Response({"status": "ok"})

class ContactSerializer(serializers.ModelSerializer):
    phone = serializers.CharField(max_length=25)

    def validate_phone(self, value):
        return phone_field(value)

    class Meta:
        model = Consultation
        fields = ("name", "phone", "message")

class GroupSerializer(ContactSerializer):
    date = serializers.RegexField(r"^[0-9]{4}/[0-9]{2}/[0-9]{2}$")
    travelers = serializers.IntegerField(min_value=1, max_value=100)
    threshold = serializers.IntegerField(min_value=1, max_value=500)

    class Meta:
        model = GroupRequest
        fields = (*ContactSerializer.Meta.fields, "destination", "date", "travelers", "threshold")

class ConsultationAPI(generics.CreateAPIView):
    serializer_class = ContactSerializer
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "contact"

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        row = serializer.save(reference=f"JB-{uuid4().hex[:16].upper()}")
        whatsapp = json.loads((settings.BASE_DIR / "settings.json").read_text()).get("whatsapp", "")
        recipient = "".join(c for c in whatsapp if c.isascii() and c.isdigit())
        message = f"درخواست مشاورهٔ سفر — جور کن بریم\nنام: {row.name}\nشماره موبایل: {row.phone}\nتوضیحات: {row.message}\nکد پیگیری: {row.reference}"
        return Response({"reference": row.reference, "whatsapp_url": f"https://wa.me/{recipient}?{urlencode({'text': message})}" if recipient else ""}, status=201)

class GroupAPI(ConsultationAPI):
    serializer_class = GroupSerializer

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                row = serializer.save(reference=f"JG-{uuid4().hex[:16].upper()}")
        except IntegrityError as exc:
            raise ValidationError("درخواست مشابه قبلاً ثبت شده است.") from exc
        count = GroupRequest.objects.filter(destination=row.destination, date=row.date, threshold=row.threshold).aggregate(total=Sum("travelers"))["total"]
        return Response({"reference": row.reference, "interested": count, "threshold": row.threshold, "ready": count >= row.threshold}, status=201)

@extend_schema(responses=inline_serializer("GroupSummary", {"destination": serializers.CharField(), "date": serializers.CharField(), "threshold": serializers.IntegerField(), "interested": serializers.IntegerField()}, many=True))
@api_view(["GET"])
@permission_classes([AllowAny])
@authentication_classes([])
def groups(request):
    return Response(list(GroupRequest.objects.values("destination", "date", "threshold")
                         .annotate(interested=Sum("travelers")).order_by("date")[:20]))

class FAQSerializer(serializers.ModelSerializer):
    class Meta:
        model = FAQ
        fields = ("id", "question", "answer")

class FAQs(generics.ListAPIView):
    queryset = FAQ.objects.filter(is_active=True).order_by("ordering", "pk")
    serializer_class = FAQSerializer
    permission_classes = [AllowAny]
    authentication_classes = []
    pagination_class = None


class BannerSerializer(serializers.ModelSerializer):
    image = serializers.ImageField(read_only=True)

    class Meta:
        from .models import Banner
        model = Banner
        fields = ("id", "title", "description", "image", "link")

    def to_representation(self, instance):
        result = super().to_representation(instance)
        result["image"] = instance.image.url
        return result


class Banners(generics.ListAPIView):
    serializer_class = BannerSerializer
    permission_classes = [AllowAny]
    authentication_classes = []
    pagination_class = None

    def get_queryset(self):
        from django.utils import timezone

        now = timezone.now()
        return BannerSerializer.Meta.model.objects.filter(is_active=True).filter(
            Q(starts_at__isnull=True) | Q(starts_at__lte=now),
            Q(ends_at__isnull=True) | Q(ends_at__gt=now),
        ).order_by("ordering", "pk")
