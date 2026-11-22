from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from io import BytesIO

import jdatetime

from django.db import IntegrityError, transaction
from django.db.models import Count, Sum
from django.db.models.deletion import ProtectedError
from django.db.models.functions import TruncDay
from django.http import FileResponse
from django.utils import timezone
from django_filters import rest_framework as filters
from openpyxl import Workbook
from rest_framework import generics, serializers, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import BasePermission
from rest_framework.response import Response

from apps.accounts.models import CustomUser
from apps.audit.models import AuditLog
from apps.payments.api import PaymentSerializer
from apps.payments.models import Payment
from apps.payments.services import review
from apps.reservations.api import ChangeSerializer, ReservationSerializer
from apps.reservations.models import Reservation, ReservationChangeRequest
from apps.reservations.services import review_change
from apps.tours.api import TourSerializer
from apps.tours.models import Tour, TourImage
from apps.tours.services import save_tour

class StaffPermission(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        if not user.is_authenticated or not user.is_staff:
            return False
        permission = getattr(view, "required_permission", "")
        queryset = getattr(view, "queryset", None)
        if queryset is not None and not permission:
            model = queryset.model._meta
            verb = {"GET": "view", "HEAD": "view", "OPTIONS": "view", "POST": "add",
                    "PATCH": "change", "PUT": "change", "DELETE": "delete"}[request.method]
            permission = f"{model.app_label}.{verb}_{model.model_name}"
        return not permission or user.has_perm(permission)

class StaffPaymentSerializer(PaymentSerializer):
    phone = serializers.CharField(source="user.phone_number", read_only=True)
    customer = serializers.CharField(source="user.get_full_name", read_only=True)
    reviewer = serializers.CharField(source="reviewed_by.get_full_name", read_only=True, default="")
    expected_amount = serializers.IntegerField(source="reservation.total_price", read_only=True)
    passenger_count = serializers.IntegerField(source="reservation.passenger_count", read_only=True)
    history = serializers.SerializerMethodField()

    class Meta(PaymentSerializer.Meta):
        fields = PaymentSerializer.Meta.fields + ("phone", "customer", "reviewer", "internal_note", "history", "expected_amount", "passenger_count")

    def get_history(self, payment) -> list[dict]:
        if self.context.get("detail"):
            return list(AuditLog.objects.filter(target_type="payments.Payment", target_id=str(payment.pk))
                        .order_by("-created_at").values("action", "description", "created_at", "actor_id"))
        return []

class PaymentFilter(filters.FilterSet):
    after = filters.IsoDateTimeFilter(field_name="updated_at", lookup_expr="gte")
    before = filters.IsoDateTimeFilter(field_name="updated_at", lookup_expr="lte")
    min_amount = filters.NumberFilter(field_name="amount", lookup_expr="gte")
    max_amount = filters.NumberFilter(field_name="amount", lookup_expr="lte")

    class Meta:
        model = Payment
        fields = ("payment_status",)

class StaffPayments(generics.ListAPIView):
    permission_classes = [StaffPermission]
    queryset = Payment.objects.select_related("user", "reviewed_by", "reservation__tour").order_by("-updated_at", "-pk")
    serializer_class = StaffPaymentSerializer
    filterset_class = PaymentFilter
    search_fields = ("user__phone_number", "reservation__reservation_code", "tracking_code")

class StaffPaymentDetail(generics.RetrieveAPIView):
    permission_classes = [StaffPermission]
    serializer_class = StaffPaymentSerializer
    queryset = StaffPayments.queryset
    def get_serializer_context(self):
        return {**super().get_serializer_context(), "detail": True}

    def get(self, request, *args, **kwargs):
        return self.retrieve(request, *args, **kwargs)

class ReviewInput(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True, max_length=3000)
    internal_note = serializers.CharField(required=False, allow_blank=True, max_length=3000)

class ReviewPayment(generics.GenericAPIView):
    permission_classes = [StaffPermission]
    required_permission = "payments.review_payment"
    serializer_class = ReviewInput
    approved = False

    @extend_schema(responses=StaffPaymentSerializer)
    def post(self, request, pk):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payment = review(pk, request.user, self.approved, **serializer.validated_data)
        return Response(StaffPaymentSerializer(payment, context={"detail": True}).data)

class StaffReservationSerializer(ReservationSerializer):
    user_phone = serializers.CharField(source="user.phone_number", read_only=True)
    user_id = serializers.IntegerField(read_only=True)

    class Meta(ReservationSerializer.Meta):
        fields = ReservationSerializer.Meta.fields + ("user_phone", "user_id")

class ReservationFilter(filters.FilterSet):
    after = filters.IsoDateTimeFilter(field_name="created_at", lookup_expr="gte")
    before = filters.IsoDateTimeFilter(field_name="created_at", lookup_expr="lte")

    class Meta:
        model = Reservation
        fields = ("reservation_status", "user")

class StaffReservations(generics.ListAPIView):
    permission_classes = [StaffPermission]
    queryset = Reservation.objects.select_related("tour", "user", "payment").prefetch_related("passengers").all()
    serializer_class = StaffReservationSerializer
    filterset_class = ReservationFilter
    search_fields = ("reservation_code", "contact_phone", "user__phone_number")

class StaffReservationDetail(generics.RetrieveAPIView):
    permission_classes = [StaffPermission]
    serializer_class = StaffReservationSerializer
    queryset = StaffReservations.queryset
    def get(self, request, *args, **kwargs):
        return self.retrieve(request, *args, **kwargs)

class StaffChanges(generics.ListAPIView):
    permission_classes = [StaffPermission]
    queryset = ReservationChangeRequest.objects.order_by("-pk")
    serializer_class = ChangeSerializer
    filterset_fields = ("status", "reservation")

class ReviewChange(generics.GenericAPIView):
    permission_classes = [StaffPermission]
    required_permission = "reservations.manage_reservation"
    serializer_class = ReviewInput
    approved = False

    @extend_schema(responses=ChangeSerializer)
    def post(self, request, pk):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        change = review_change(pk, request.user, self.approved, serializer.validated_data.get("note", ""))
        return Response(ChangeSerializer(change).data)

class StaffTourSerializer(TourSerializer):
    def validate(self, data):
        def value(key):
            return data.get(key, getattr(self.instance, key, None))

        if value("end_date") and value("start_date") and value("end_date") < value("start_date"):
            raise serializers.ValidationError({"end_date": "تاریخ پایان باید پس از تاریخ شروع باشد."})
        if value("discounted_price") is not None and value("original_price") is not None and value("discounted_price") > value("original_price"):
            raise serializers.ValidationError({"discounted_price": "قیمت با تخفیف بیش از قیمت اصلی است."})
        return data

    @transaction.atomic
    def create(self, data):
        extra = data.pop("extra_categories", [])
        result = save_tour(Tour(**data), self.context["request"].user)
        result.extra_categories.set(extra)
        return result

    @transaction.atomic
    def update(self, instance, data):
        instance = Tour.objects.select_for_update().get(pk=instance.pk)
        extra = data.pop("extra_categories", None)
        for key, value in data.items():
            setattr(instance, key, value)
        save_tour(instance, self.context["request"].user)
        if extra is not None:
            instance.extra_categories.set(extra)
        return instance

class StaffTours(viewsets.ModelViewSet):
    permission_classes = [StaffPermission]
    queryset = Tour.objects.prefetch_related("images").order_by("-pk")
    serializer_class = StaffTourSerializer
    search_fields = ("title", "slug")
    filterset_fields = ("is_published", "category", "destination")

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError as exc:
            raise ValidationError("این تور دارای رزرو است. انتشار آن را متوقف کنید.") from exc

class StaffImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = TourImage
        fields = "__all__"

class StaffImages(viewsets.ModelViewSet):
    permission_classes = [StaffPermission]
    queryset = TourImage.objects.all()
    serializer_class = StaffImageSerializer
    filterset_fields = ("tour",)

class StaffUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomUser
        fields = ("id", "phone_number", "first_name", "last_name", "email", "is_active", "date_joined")
        read_only_fields = ("phone_number", "first_name", "last_name", "email", "date_joined")

    def validate_is_active(self, value):
        if self.instance and not value and (self.instance.is_staff or self.instance.pk == self.context["request"].user.pk):
            raise serializers.ValidationError("غیرفعال‌سازی مدیر از این پنل مجاز نیست.")
        return value

class StaffUsers(viewsets.ReadOnlyModelViewSet):
    permission_classes = [StaffPermission]
    queryset = CustomUser.objects.order_by("-date_joined", "-pk")
    serializer_class = StaffUserSerializer
    search_fields = ("phone_number", "first_name", "last_name")
    filterset_fields = ("is_active",)

    @action(detail=True, methods=["patch"])
    def activity(self, request, pk=None):
        serializer = self.get_serializer(self.get_object(), data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

def revenue_rows():
    return Payment.objects.filter(payment_status=Payment.Status.APPROVED)

class DailyTotal(serializers.Serializer):
    day = serializers.DateTimeField()
    total = serializers.IntegerField()

class StaffOverviewSerializer(serializers.Serializer):
    users = serializers.IntegerField()
    tours = serializers.IntegerField()
    published = serializers.IntegerField()
    reservations = serializers.IntegerField()
    today = serializers.IntegerField()
    pending_reservations = serializers.IntegerField()
    pending = serializers.IntegerField()
    approved = serializers.IntegerField()
    rejected = serializers.IntegerField()
    revenue = serializers.IntegerField()
    month_revenue = serializers.IntegerField()
    pending_amount = serializers.IntegerField()
    rejected_amount = serializers.IntegerField()
    revenue_series = DailyTotal(many=True)
    reservation_series = DailyTotal(many=True)

class StaffOverview(generics.GenericAPIView):
    serializer_class = StaffOverviewSerializer
    permission_classes = [StaffPermission]
    required_permission = "audit.view_auditlog"

    def get(self, request):
        today = timezone.localdate()
        today_jalali = jdatetime.date.fromgregorian(date=today)
        month = today_jalali.replace(day=1).togregorian()
        approved = revenue_rows()
        reservations = Reservation.objects.all()
        pending = Payment.objects.filter(payment_status="PENDING")
        rejected = Payment.objects.filter(payment_status="REJECTED")
        return Response({
            "users": CustomUser.objects.count(), "tours": Tour.objects.count(),
            "published": Tour.objects.filter(is_published=True).count(), "reservations": reservations.count(),
            "today": reservations.filter(created_at__date=today).count(),
            "pending_reservations": reservations.filter(reservation_status="PENDING_PAYMENT").count(),
            "pending": pending.count(), "pending_amount": pending.aggregate(total=Sum("amount", default=0))["total"],
            "approved": approved.count(), "rejected": rejected.count(),
            "rejected_amount": rejected.aggregate(total=Sum("amount", default=0))["total"],
            "revenue": approved.aggregate(total=Sum("amount", default=0))["total"],
            "month_revenue": approved.filter(reviewed_at__date__gte=month).aggregate(total=Sum("amount", default=0))["total"],
            "revenue_series": list(approved.filter(reviewed_at__date__gte=month).annotate(day=TruncDay("reviewed_at")).values("day").annotate(total=Sum("amount")).order_by("day")),
            "reservation_series": list(reservations.filter(created_at__date__gte=month).annotate(day=TruncDay("created_at")).values("day").annotate(total=Count("id")).order_by("day")),
        })

class ExportPayments(generics.GenericAPIView):
    permission_classes = [StaffPermission]
    required_permission = "payments.view_payment"

    @extend_schema(responses={(200, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"): OpenApiTypes.BINARY})
    def get(self, request):
        workbook = Workbook(write_only=True)
        sheet = workbook.create_sheet("Approved")
        sheet.append(["Reservation", "Amount (toman)", "Approved at"])
        for code, amount, timestamp in revenue_rows().values_list("reservation__reservation_code", "amount", "reviewed_at").iterator():
            sheet.append([code, amount, timestamp.isoformat() if timestamp else ""])
        buffer = BytesIO()
        workbook.save(buffer)
        buffer.seek(0)
        return FileResponse(buffer, as_attachment=True, filename="approved-payments.xlsx")

def content_viewset(model, *, read_only=()):
    meta = type("Meta", (), {"model": model, "fields": "__all__", "read_only_fields": read_only})
    serializer = type(f"{model.__name__}AdminSerializer", (serializers.ModelSerializer,), {"Meta": meta})
    class ContentAdmin(viewsets.ModelViewSet):
        def perform_create(self, serializer):
            self.save_record(serializer)

        def perform_update(self, serializer):
            self.save_record(serializer)

        def save_record(self, serializer):
            try:
                with transaction.atomic():
                    serializer.save()
            except IntegrityError as exc:
                raise ValidationError("مقادیر با محدودیت‌های ثبت تعارض دارند.") from exc

        def perform_destroy(self, instance):
            try:
                instance.delete()
            except ProtectedError as exc:
                raise ValidationError("این مورد در داده‌های دیگری استفاده می‌شود.") from exc

    return type(f"{model.__name__}Admin", (ContentAdmin,), {
        "permission_classes": [StaffPermission], "queryset": model.objects.order_by("-pk"), "serializer_class": serializer,
    })

class CancelReservation(generics.GenericAPIView):
    permission_classes = [StaffPermission]
    required_permission = "reservations.manage_reservation"
    serializer_class = ReviewInput

    @extend_schema(responses=StaffReservationSerializer)
    def post(self, request, pk):
        from apps.reservations.services import cancel

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reservation = cancel(pk, request.user, serializer.validated_data.get("note", ""))
        return Response(StaffReservationSerializer(reservation).data)
