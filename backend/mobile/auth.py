from django.urls import resolve
from rest_framework_simplejwt.authentication import JWTAuthentication

CLIENT_CLAIM = "client"  # JWT claim that marks a session started in the app
MOBILE = "mobile"


def is_app_token(token):
    return hasattr(token, "get") and token.get(CLIENT_CLAIM) == MOBILE


class SessionAwareJWTAuthentication(JWTAuthentication):
    """
    The usual JWT login. Sessions started in the mobile app (their token says so, and keeps saying so when it is refreshed)
    may only use the modules the super admin switched on for the app. Portal sessions are not affected.

    Done during authentication rather than in a permission class because views replace the default permissions.
    """

    def authenticate(self, request):
        result = super().authenticate(request)
        if result and is_app_token(result[1]):
            from .services import check_access  # not at the top: DRF imports this file while it is still loading itself
            check_access(result[0], request.resolver_match or resolve(request.path_info))
        return result
