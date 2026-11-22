from drf_spectacular.extensions import OpenApiAuthenticationExtension

class CookieJWTScheme(OpenApiAuthenticationExtension):
    target_class = "apps.accounts.authentication.CookieJWTAuthentication"
    name = ["jwtCookie", "jwtBearer"]

    def get_security_requirement(self, auto_schema):
        return [{"jwtCookie": []}, {"jwtBearer": []}]

    def get_security_definition(self, auto_schema):
        return [
            {"type": "apiKey", "in": "cookie", "name": "jb_access",
             "description": "For cookie-authenticated writes, also send X-CSRFToken from GET /api/v1/auth/csrf/."},
            {"type": "http", "scheme": "bearer", "bearerFormat": "JWT"},
        ]
