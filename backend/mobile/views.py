from django.db import transaction
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from core.audit import audit
from core.roles import is_super_admin

from .models import MobileModule
from .modules import catalogue
from .services import audience, modules_for, switches


class MyModulesView(APIView):
    """Menu of the mobile app: the modules the signed-in user can open there."""

    def get(self, request):
        return Response({"modules": [
            {"key": m.key, "label": m.label_for(request.user), "group": m.group, "icon": m.icon, "links": m.links,
             "resource": m.key[2:] if m.key.startswith("m/") else None} for m in modules_for(request.user)]})


class ModuleSettingsSerializer(serializers.Serializer):
    modules = serializers.DictField(child=serializers.BooleanField(), allow_empty=False)

    def validate_modules(self, value):
        unknown = sorted(set(value) - {m.key for m in catalogue()})
        if unknown:
            raise ValidationError(f"Unknown module: {', '.join(unknown)}")
        return value


def settings_payload():
    chosen = switches()
    groups = {}
    for m in catalogue():
        groups.setdefault(m.group, []).append({
            "key": m.key, "label": m.label, "icon": m.icon, "description": m.description, "audience": audience(m),
            "recommended": m.recommended, "enabled": chosen.get(m.key, m.recommended)})
    return {"groups": [{"group": g, "modules": items} for g, items in groups.items()]}


class ModuleSettingsView(APIView):
    """Super admin: which modules the mobile app shows."""

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        if not is_super_admin(request.user):
            raise PermissionDenied("Only the super admin can change the mobile app.")

    def get(self, request):
        return Response(settings_payload())

    @transaction.atomic
    def patch(self, request):
        ser = ModuleSettingsSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        before = {m.key: switches().get(m.key, m.recommended) for m in catalogue()}
        for key, enabled in ser.validated_data["modules"].items():
            MobileModule.objects.update_or_create(key=key, defaults={"enabled": enabled, "updated_by": request.user})
        changes = {k: "on" if v else "off" for k, v in ser.validated_data["modules"].items() if before[k] != v}
        if changes:
            audit(request, "update", "Mobile app modules", "mobile-modules", changes)
        return Response(settings_payload())


class ResetModulesView(ModuleSettingsView):
    """Super admin: back to the recommended modules."""

    http_method_names = ["post", "options"]

    def post(self, request):
        MobileModule.objects.all().delete()
        audit(request, "reset", "Mobile app modules", "mobile-modules")
        return Response(settings_payload())
