from drf_spectacular.utils import extend_schema
from django.conf import settings
from django.contrib.auth import authenticate, password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.middleware.csrf import get_token
from rest_framework import generics, serializers, status
from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from .models import CustomUser, normalize_phone

def phone_field(value):
    try:
        return normalize_phone(value)
    except DjangoValidationError as exc:
        raise serializers.ValidationError(exc.messages) from exc

class ProfileSerializer(serializers.ModelSerializer):
    def validate_avatar(self, value):
        if value.size > 4 * 1024 * 1024:
            raise serializers.ValidationError("حداکثر حجم تصویر ۴ مگابایت است.")
        return value

    phone = serializers.CharField(source="phone_number", read_only=True)

    class Meta:
        model = CustomUser
        fields = ("id", "phone", "phone_number", "first_name", "last_name", "email", "avatar", "is_staff")
        read_only_fields = ("phone_number", "is_staff")

class RegisterSerializer(serializers.Serializer):
    phone_number = serializers.CharField(max_length=25)
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    email = serializers.EmailField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, max_length=128, trim_whitespace=False)
    password_confirmation = serializers.CharField(write_only=True, max_length=128, trim_whitespace=False)

    def validate_phone_number(self, value):
        return phone_field(value)

    def create(self, data):
        confirmation = data.pop("password_confirmation")
        if confirmation != data["password"]:
            raise serializers.ValidationError({"password_confirmation": "تکرار رمز یکسان نیست."})
        user_fields = {key: value for key, value in data.items() if key != "password"}
        password_validation.validate_password(data["password"], CustomUser(**user_fields))
        try:
            with transaction.atomic():
                return CustomUser.objects.create_user(**data)
        except IntegrityError as exc:
            raise serializers.ValidationError({"phone_number": "این شماره قبلاً ثبت شده است."}) from exc

class CredentialsSerializer(serializers.Serializer):
    phone_number = serializers.CharField(max_length=25)
    password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=128)

    def validate_phone_number(self, value):
        return phone_field(value)

def set_tokens(response, tokens):
    for name, lifetime in (("access", 900), ("refresh", 604800)):
        if name in tokens:
            response.set_cookie(f"jb_{name}", tokens[name], max_age=lifetime, httponly=True,
                                secure=settings.SESSION_COOKIE_SECURE, samesite="Lax", path="/api/")
    return response

def session_response(user, status_code=200):
    refresh = RefreshToken.for_user(user)
    return set_tokens(Response(ProfileSerializer(user).data, status=status_code),
                      {"access": str(refresh.access_token), "refresh": str(refresh)})

class RegisteredProfile(ProfileSerializer):
    recovery_key = serializers.CharField()

    class Meta(ProfileSerializer.Meta):
        fields = (*ProfileSerializer.Meta.fields, "recovery_key")

class CSRFOutput(serializers.Serializer):
    csrfToken = serializers.CharField()

class SuccessOutput(serializers.Serializer):
    ok = serializers.BooleanField()

class RecoveryOutput(serializers.Serializer):
    recovery_key = serializers.CharField()

class CSRF(generics.GenericAPIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(responses=CSRFOutput, description="Issue the CSRF cookie and request header token.")
    def get(self, request):
        return Response({"csrfToken": get_token(request)})

class PublicAuth(generics.GenericAPIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        SessionAuthentication().enforce_csrf(request)

class Register(PublicAuth):
    serializer_class = RegisterSerializer
    throttle_scope = "register"

    @transaction.atomic
    @extend_schema(responses={201: RegisteredProfile})
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user = serializer.save()
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": exc.messages}) from exc
        response = session_response(user, status.HTTP_201_CREATED)
        response.data["recovery_key"] = issue_recovery_key(user)
        return response

class Login(PublicAuth):
    serializer_class = CredentialsSerializer
    throttle_scope = "login"

    @extend_schema(responses=ProfileSerializer)
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(request, **serializer.validated_data)
        if user is None:
            return Response({"detail": "شماره موبایل یا رمز عبور درست نیست."}, status=401)
        return session_response(user)

class Refresh(PublicAuth):
    serializer_class = TokenRefreshSerializer
    throttle_scope = "refresh"

    def post(self, request):
        cookie = request.COOKIES.get("jb_refresh")
        if not cookie and not request.data.get("refresh"):
            return Response({"detail": "نشست معتبر نیست."}, status=401)
        serializer = self.get_serializer(data={"refresh": cookie} if cookie else request.data)
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as exc:
            return Response({"detail": str(exc)}, status=401)
        tokens = serializer.validated_data
        return set_tokens(Response({"ok": True} if cookie else tokens), tokens)

class Logout(PublicAuth):
    @extend_schema(request=None, responses=SuccessOutput)
    def post(self, request):
        cookie = request.COOKIES.get("jb_refresh")
        if cookie:
            try:
                RefreshToken(cookie).blacklist()
            except TokenError:
                pass
        response = Response({"ok": True})
        for name in ("jb_access", "jb_refresh"):
            response.delete_cookie(name, path="/api/", samesite="Lax")
        return response

class Profile(generics.RetrieveUpdateAPIView):
    serializer_class = ProfileSerializer
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return self.request.user

class PasswordSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=128)
    new_password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=128)

class ChangePassword(generics.GenericAPIView):
    serializer_class = PasswordSerializer

    @extend_schema(responses=ProfileSerializer)
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not request.user.check_password(serializer.validated_data["password"]):
            raise serializers.ValidationError({"password": "رمز فعلی درست نیست."})
        new_password = serializer.validated_data["new_password"]
        try:
            password_validation.validate_password(new_password, request.user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": exc.messages}) from exc
        request.user.set_password(new_password)
        request.user.save(update_fields=["password"])
        return session_response(request.user)

def recovery_digest(key):
    import hashlib
    import re

    return hashlib.sha256(re.sub(r"[\s-]", "", key).lower().encode()).hexdigest()

def issue_recovery_key(user):
    from secrets import token_hex
    from .models import RecoveryKey

    raw = token_hex(24)
    key = "-".join(raw[i:i + 8] for i in range(0, len(raw), 8))
    RecoveryKey.objects.update_or_create(user=user, defaults={"digest": recovery_digest(key)})
    return key

class KeyInput(serializers.Serializer):
    password = serializers.CharField(write_only=True, max_length=128, trim_whitespace=False)

class RotateRecovery(generics.GenericAPIView):
    serializer_class = KeyInput
    throttle_scope = "login"

    @extend_schema(responses=RecoveryOutput)
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not request.user.check_password(serializer.validated_data["password"]):
            raise serializers.ValidationError("رمز فعلی درست نیست.")
        return Response({"recovery_key": issue_recovery_key(request.user)})

class RecoverInput(serializers.Serializer):
    phone_number = serializers.CharField(max_length=25, validators=[phone_field])
    recovery_key = serializers.CharField(write_only=True, max_length=80)
    new_password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=128)
    password_confirmation = serializers.CharField(write_only=True, trim_whitespace=False, max_length=128)

class Recover(PublicAuth):
    serializer_class = RecoverInput
    throttle_scope = "login"

    @extend_schema(responses=RecoveryOutput)
    @transaction.atomic
    def post(self, request):
        from secrets import compare_digest
        from .models import RecoveryKey

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if data["new_password"] != data["password_confirmation"]:
            raise serializers.ValidationError("تکرار رمز یکسان نیست.")
        user = CustomUser.objects.select_for_update().filter(phone_number=phone_field(data["phone_number"]), is_active=True).first()
        stored = RecoveryKey.objects.select_for_update().filter(user=user).first() if user else None
        verified = compare_digest(recovery_digest(data["recovery_key"]), stored.digest if stored else "0" * 64)
        if not (stored and verified):
            raise serializers.ValidationError("شماره موبایل یا کلید بازیابی درست نیست.")
        try:
            password_validation.validate_password(data["new_password"], user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": exc.messages}) from exc
        user.set_password(data["new_password"])
        user.save(update_fields=["password"])
        return Response({"recovery_key": issue_recovery_key(user)})
