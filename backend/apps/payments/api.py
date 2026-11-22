from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from pathlib import Path

from PIL import Image, UnidentifiedImageError
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import generics, serializers
from rest_framework.exceptions import NotFound
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.reverse import reverse

from .models import Payment, PaymentSettings
from .services import submit

class BankSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentSettings
        fields = ("card_number", "account_holder", "bank_name", "description")

class BankInfo(generics.RetrieveAPIView):
    serializer_class = BankSerializer

    def get_object(self):
        return get_object_or_404(PaymentSettings, is_active=True)

class PaymentSerializer(serializers.ModelSerializer):
    receipt_url = serializers.SerializerMethodField()
    reservation_code = serializers.CharField(source="reservation.reservation_code", read_only=True)
    tour_title = serializers.CharField(source="reservation.tour.title", read_only=True)

    class Meta:
        model = Payment
        fields = ("id", "reservation", "reservation_code", "tour_title", "amount", "payment_method",
                  "receipt_url", "tracking_code", "payer_card_number", "payment_status", "admin_note",
                  "created_at", "updated_at", "reviewed_at")

    def get_receipt_url(self, payment) -> str | None:
        return reverse("receipt", kwargs={"pk": payment.pk}) if payment.receipt_image else None

def validate_receipt(file):
    extension = Path(file.name).suffix.lower()
    if file.size > 8 * 1024 * 1024:
        raise serializers.ValidationError("حداکثر حجم رسید ۸ مگابایت است.")
    try:
        if extension == ".pdf":
            header = file.read(8)
            file.seek(max(0, file.size - 1024))
            if not header.startswith(b"%PDF-") or not file.read().rstrip().endswith(b"%%EOF"):
                raise ValueError
        else:
            formats = {".jpg": "JPEG", ".jpeg": "JPEG", ".png": "PNG"}
            if extension not in formats:
                raise ValueError
            with Image.open(file) as image:
                if image.format != formats[extension] or image.width * image.height > 25_000_000:
                    raise ValueError
                image.verify()
    except (ValueError, OSError, SyntaxError, UnidentifiedImageError, Image.DecompressionBombError) as exc:
        raise serializers.ValidationError("فایل رسید باید JPG، PNG یا PDF معتبر باشد.") from exc
    finally:
        file.seek(0)
    return file

class ReceiptInput(serializers.Serializer):
    receipt_image = serializers.FileField(validators=[validate_receipt], required=False)
    tracking_code = serializers.CharField(max_length=64, required=False)
    payer_card_number = serializers.RegexField(r"^[0-9]{4}$", required=False, allow_blank=True)
    amount = serializers.IntegerField(min_value=0, required=False)

class SubmitInput(ReceiptInput):
    reservation = serializers.IntegerField(min_value=1)

def visible_payments(request):
    rows = Payment.objects.select_related("reservation__tour", "user", "reviewed_by").order_by("-updated_at", "-pk")
    if request.user.is_staff and request.user.has_perm("payments.view_payment"):
        return rows
    return rows.filter(user=request.user)

class MyPayments(generics.ListAPIView):
    queryset = Payment.objects.none()
    serializer_class = PaymentSerializer

    def get_queryset(self):
        return visible_payments(self.request).filter(user=self.request.user)

class PaymentDetail(generics.RetrieveAPIView):
    queryset = Payment.objects.none()
    serializer_class = PaymentSerializer

    def get_queryset(self):
        return visible_payments(self.request).filter(user=self.request.user)

class ProtectedReceipt(generics.GenericAPIView):
    @extend_schema(responses={(200, "application/octet-stream"): OpenApiTypes.BINARY})
    def get(self, request, pk):
        payment = get_object_or_404(visible_payments(request), pk=pk)
        if not payment.receipt_image:
            raise NotFound()
        try:
            file = payment.receipt_image.open("rb")
        except FileNotFoundError as exc:
            raise NotFound() from exc
        ext = Path(payment.receipt_image.name).suffix
        mime = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".pdf": "application/pdf"}[ext]
        response = FileResponse(file, filename=f"receipt{ext}", content_type=mime, as_attachment=ext == ".pdf")
        response["Cache-Control"] = "private, no-store"
        response["Content-Security-Policy"] = "sandbox; default-src 'none'"
        return response

class SubmitReceipt(generics.GenericAPIView):
    serializer_class = SubmitInput
    parser_classes = [MultiPartParser, FormParser]

    @extend_schema(responses={200: PaymentSerializer, 201: PaymentSerializer})
    def post(self, request, pk=None):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        fields = serializer.validated_data
        if pk is None:
            reservation_id = fields.pop("reservation")
        else:
            reservation_id = get_object_or_404(Payment.objects.filter(user=request.user), pk=pk).reservation_id
        payment = submit(request.user, reservation_id, fields, pk)
        return Response(PaymentSerializer(payment).data, status=201 if pk is None else 200)

class ResubmitReceipt(SubmitReceipt):
    serializer_class = ReceiptInput
