from drf_spectacular.utils import extend_schema
from django.shortcuts import get_object_or_404
from rest_framework import generics, serializers
from rest_framework.response import Response

from apps.favorites.models import Favorite
from apps.notifications.models import Notification
from apps.payments.models import Payment
from apps.reservations.models import Reservation
from apps.tours.models import Tour

class FavoriteSerializer(serializers.ModelSerializer):
    tour = serializers.SlugRelatedField(queryset=Tour.objects.filter(is_published=True), slug_field="slug")
    title = serializers.CharField(source="tour.title", read_only=True)

    class Meta:
        model = Favorite
        fields = ("id", "tour", "title", "created_at")

class Favorites(generics.ListCreateAPIView):
    queryset = Favorite.objects.none()
    filterset_fields = ("tour__slug",)
    serializer_class = FavoriteSerializer

    def get_queryset(self):
        return Favorite.objects.filter(user=self.request.user).select_related("tour").order_by("-pk")

    def perform_create(self, serializer):
        serializer.instance, _ = Favorite.objects.get_or_create(user=self.request.user, **serializer.validated_data)

class FavoriteDetail(Favorites, generics.DestroyAPIView):
    http_method_names = ["delete", "options"]

class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        exclude = ("user",)

class Notifications(generics.ListAPIView):
    queryset = Notification.objects.none()
    serializer_class = NotificationSerializer

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user).order_by("-pk")

class ReadNotification(Notifications):
    @extend_schema(request=None, responses=NotificationSerializer)
    def post(self, request, pk):
        notification = get_object_or_404(self.get_queryset(), pk=pk)
        notification.is_read = True
        notification.save(update_fields=["is_read"])
        return Response(self.get_serializer(notification).data)

class OverviewSerializer(serializers.Serializer):
    reservations = serializers.IntegerField()
    payments = serializers.IntegerField()
    unread_notifications = serializers.IntegerField()

class Overview(generics.GenericAPIView):
    serializer_class = OverviewSerializer
    def get(self, request):
        return Response({
            "reservations": Reservation.objects.filter(user=request.user).count(),
            "payments": Payment.objects.filter(user=request.user).count(),
            "unread_notifications": Notification.objects.filter(user=request.user, is_read=False).count(),
        })

class LegacyBookingSerializer(serializers.Serializer):
    id = serializers.CharField(source="source_id")
    tour = serializers.CharField(source="payload.tour_id", default="")
    date = serializers.CharField(source="payload.date", default="")
    amount = serializers.IntegerField(source="payload.amount")
    travelers = serializers.IntegerField(source="payload.travelers", default=0)
    status = serializers.CharField(source="payload.status", default="")
    payment_plan = serializers.CharField(source="payload.payment_plan", default="")

class LegacyBookingHistory(generics.ListAPIView):
    serializer_class = LegacyBookingSerializer

    def get_queryset(self):
        from apps.content.models import LegacyRecord

        return LegacyRecord.objects.filter(
            source_table="bookings", payload__django_user_id=self.request.user.pk,
        ).order_by("-payload__created", "-pk")
