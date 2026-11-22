from django.apps import apps
from django.contrib import admin, messages
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.forms import UserChangeForm, UserCreationForm
from django.core.exceptions import PermissionDenied
from django.shortcuts import redirect
from django.urls import path, reverse
from django.utils.html import format_html
from rest_framework.exceptions import APIException

from apps.accounts.models import CustomUser, RecoveryKey
from apps.content.models import LegacyRecord
from apps.payments.models import Payment
from apps.payments.services import review
from apps.reservations.models import Reservation, ReservationChangeRequest
from apps.reservations.services import review_change
from apps.tours.models import Tour, TourImage
from apps.tours.services import save_tour

class CreateUser(UserCreationForm):
    class Meta(UserCreationForm.Meta):
        model = CustomUser
        fields = ("phone_number",)

class ChangeUser(UserChangeForm):
    class Meta(UserChangeForm.Meta):
        model = CustomUser

@admin.register(CustomUser)
class AccountsAdmin(UserAdmin):
    add_form = CreateUser
    form = ChangeUser
    list_display = ("phone_number", "first_name", "last_name", "is_active", "is_staff", "date_joined")
    search_fields = ("phone_number", "first_name", "last_name", "email")
    ordering = ("-date_joined",)
    fieldsets = (
        (None, {"fields": ("phone_number", "password")}),
        ("Profile", {"fields": ("first_name", "last_name", "email", "avatar")}),
        ("Permissions", {"fields": ("is_active", "is_staff", "is_superuser", "groups", "user_permissions")}),
    )
    add_fieldsets = ((None, {"fields": ("phone_number", "password1", "password2")}),)

    def has_add_permission(self, request):
        return request.user.is_superuser

    def has_change_permission(self, request, obj=None):
        return request.user.is_superuser

    def has_delete_permission(self, request, obj=None):
        return request.user.is_superuser

class TourImages(admin.TabularInline):
    model = TourImage
    extra = 0

@admin.register(Tour)
class TourAdmin(admin.ModelAdmin):
    list_display = ("title", "start_date", "capacity", "available_capacity", "is_published")
    list_filter = ("is_published", "category", "destination")
    search_fields = ("title", "slug")
    ordering = ("-start_date",)
    readonly_fields = ("available_capacity", "created_at", "updated_at")
    autocomplete_fields = ("category", "destination")
    inlines = [TourImages]

    def get_form(self, request, obj=None, **kwargs):
        base = super().get_form(request, obj, **kwargs)

        class CapacityForm(base):
            def clean_capacity(self):
                capacity = self.cleaned_data["capacity"]
                if obj and capacity < obj.capacity - obj.available_capacity:
                    from django.forms import ValidationError
                    raise ValidationError("ظرفیت کمتر از تعداد جای اختصاص‌یافته است.")
                return capacity

        return CapacityForm

    def save_model(self, request, obj, form, change):
        save_tour(obj, request.user)

class ReadOnly(admin.ModelAdmin):
    def get_readonly_fields(self, request, obj=None):
        return [field.name for field in self.model._meta.concrete_fields if field.name != "receipt_image"]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

@admin.register(Reservation)
class ReservationAdmin(ReadOnly):
    list_display = ("reservation_code", "tour", "reservation_status", "passenger_count", "total_price")
    list_filter = ("reservation_status", "payment_status")
    search_fields = ("reservation_code", "contact_phone", "user__phone_number")

@admin.register(Payment)
class PaymentAdmin(ReadOnly):
    list_display = ("id", "reservation", "amount", "payment_status", "updated_at")
    list_filter = ("payment_status",)
    search_fields = ("reservation__reservation_code", "user__phone_number", "tracking_code")
    exclude = ("receipt_image",)
    change_form_template = "admin/payments/payment/change_form.html"

    def get_urls(self):
        return [
            path("<int:pk>/decision/", self.admin_site.admin_view(self.decision), name="payment-decision"),
            *super().get_urls(),
        ]

    def get_readonly_fields(self, request, obj=None):
        return [*super().get_readonly_fields(request, obj), "receipt"]

    def render_change_form(self, request, context, *args, **kwargs):
        context["can_review_receipt"] = request.user.has_perm("payments.review_payment")
        return super().render_change_form(request, context, *args, **kwargs)

    @admin.display(description="رسید")
    def receipt(self, payment):
        if not payment.receipt_image:
            return "رزرو بدون واریز"
        return format_html('<a href="{}" target="_blank" rel="noopener">مشاهده رسید</a>', reverse("django-receipt", args=[payment.pk]))

    def decision(self, request, pk):
        if request.method != "POST" or not request.user.has_perm("payments.review_payment"):
            raise PermissionDenied
        action = request.POST.get("decision")
        if action not in ("approve", "reject"):
            raise PermissionDenied
        try:
            review(pk, request.user, action == "approve", request.POST.get("note", "")[:3000],
                   request.POST.get("internal_note", "")[:3000])
        except APIException as exc:
            self.message_user(request, str(exc.detail), messages.ERROR)
        else:
            self.message_user(request, "نتیجه بررسی ثبت شد.", messages.SUCCESS)
        return redirect("admin:payments_payment_change", pk)

@admin.register(ReservationChangeRequest)
class ChangeAdmin(ReadOnly):
    list_display = ("id", "reservation", "old_tour", "new_tour", "status")
    list_filter = ("status",)

@admin.register(LegacyRecord)
class LegacyHistoryAdmin(ReadOnly):
    list_display = ("source_table", "source_id")
    list_filter = ("source_table",)
    search_fields = ("source_id",)

@admin.register(RecoveryKey)
class RecoveryAdmin(ReadOnly):
    exclude = ("digest",)

    def get_readonly_fields(self, request, obj=None):
        return ("id", "user")

class NamedAdmin(admin.ModelAdmin):
    search_fields = ("pk",)
    def get_search_fields(self, request):
        return tuple(field.name for field in self.model._meta.concrete_fields if field.name in ("title", "slug", "name", "code", "question", "reference"))

for label in ("categories", "destinations", "tours", "reservations", "payments", "reviews",
              "favorites", "notifications", "discounts", "content", "audit"):
    for model in apps.get_app_config(label).get_models():
        if not admin.site.is_registered(model):
            base = ReadOnly if model._meta.model_name in ("auditlog", "legacyrecord", "reservationpassenger") else NamedAdmin
            admin.site.register(model, base)
