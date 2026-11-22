from drf_spectacular.utils import extend_schema
from django.utils import timezone
from rest_framework import generics, serializers, status
from rest_framework.response import Response

from apps.accounts.api import phone_field
from apps.tours.models import Tour
from .models import Reservation, ReservationChangeRequest, ReservationPassenger
from .services import request_change, reserve

class PassengerSerializer(serializers.ModelSerializer):
    national_id = serializers.RegexField(r"^[0-9]{10}$")

    class Meta:
        model = ReservationPassenger
        fields = ("first_name", "last_name", "national_id", "birth_date", "passenger_type")

    def validate_birth_date(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("تاریخ تولد معتبر نیست.")
        return value

class ReservationSerializer(serializers.ModelSerializer):
    passengers = PassengerSerializer(many=True, read_only=True)
    tour_title = serializers.CharField(source="tour.title", read_only=True)
    tour_slug = serializers.SlugField(source="tour.slug", read_only=True)
    payment_id = serializers.IntegerField(source="payment.pk", read_only=True, default=None)

    class Meta:
        model = Reservation
        fields = ("id", "tour_slug", "tour_title", "reservation_code", "passenger_count", "total_price",
                  "subtotal", "discount_code", "discount_amount", "reservation_status", "payment_status", "contact_phone", "description", "expires_at",
                  "created_at", "updated_at", "passengers", "payment_id")

class ReserveSerializer(serializers.Serializer):
    request_id = serializers.UUIDField(required=False)
    tour = serializers.SlugField(allow_unicode=True)
    contact_phone = serializers.CharField(max_length=25, validators=[phone_field])
    description = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    discount_code = serializers.CharField(max_length=32, required=False, allow_blank=True)
    passengers = PassengerSerializer(many=True, allow_empty=False, max_length=100)

    def validate_passengers(self, value):
        if len({person["national_id"] for person in value}) != len(value):
            raise serializers.ValidationError("کد ملی مسافران تکراری است.")
        return value

    def validate_contact_phone(self, value):
        return phone_field(value)

class Reservations(generics.ListCreateAPIView):
    queryset = Reservation.objects.none()
    serializer_class = ReservationSerializer

    def get_queryset(self):
        return Reservation.objects.filter(user=self.request.user).select_related("tour", "payment").prefetch_related("passengers")

    @extend_schema(request=ReserveSerializer, responses={201: ReservationSerializer})
    def post(self, request, *args, **kwargs):
        serializer = ReserveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        result = reserve(request.user, data["tour"], data["passengers"], data["contact_phone"], data.get("description", ""), data.get("discount_code", ""), data.get("request_id"))
        return Response(ReservationSerializer(result).data, status=status.HTTP_201_CREATED)

class ReservationDetail(generics.RetrieveAPIView):
    serializer_class = ReservationSerializer
    queryset = Reservation.objects.none()
    get_queryset = Reservations.get_queryset
    http_method_names = ["get", "head", "options"]

    def get(self, request, *args, **kwargs):
        return self.retrieve(request, *args, **kwargs)

class ChangeSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReservationChangeRequest
        fields = ("id", "reservation", "old_tour", "new_tour", "requested_start_date",
                  "requested_end_date", "status", "admin_note", "created_at", "reviewed_at")

class ChangeInput(serializers.Serializer):
    new_tour = serializers.SlugRelatedField(queryset=Tour.objects.filter(is_published=True), slug_field="slug")

class Changes(generics.ListCreateAPIView):
    queryset = ReservationChangeRequest.objects.none()
    serializer_class = ChangeSerializer

    def get_queryset(self):
        return ReservationChangeRequest.objects.filter(reservation__user=self.request.user, reservation_id=self.kwargs["pk"]).order_by("-pk")

    @extend_schema(request=ChangeInput, responses={201: ChangeSerializer})
    def post(self, request, *args, **kwargs):
        serializer = ChangeInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = request_change(Reservation.objects.filter(user=request.user), self.kwargs["pk"], serializer.validated_data["new_tour"])
        return Response(ChangeSerializer(result).data, status=201)
