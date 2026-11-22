from rest_framework.authentication import SessionAuthentication
from rest_framework_simplejwt.authentication import JWTAuthentication

class CookieJWTAuthentication(JWTAuthentication):
    def authenticate(self, request):
        if self.get_header(request) is not None:
            return super().authenticate(request)
        raw = request.COOKIES.get("jb_access")
        if raw:
            SessionAuthentication().enforce_csrf(request)
            token = self.get_validated_token(raw)
            return self.get_user(token), token
        return None
