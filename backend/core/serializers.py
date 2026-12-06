from rest_framework import serializers
from rest_framework.validators import UniqueTogetherValidator, UniqueValidator

from .branching import current_scope

AUTO_USER_FIELDS = {
    "created_by", "recorded_by", "marked_by", "entered_by", "received_by",
    "issued_by", "uploaded_by", "author", "applied_by", "sender", "submitted_by",
}


SUPER_ONLY_FIELDS = ("branch", "can_view_all_genders")  # only the super admin may set these


def _unscope_validators(validators):
    """Uniqueness must be checked across all branches (the DB constraint is global)."""
    for v in validators:
        if isinstance(v, (UniqueValidator, UniqueTogetherValidator)):
            v.queryset = v.queryset.model._base_manager.all()
    return validators


class LabeledModelSerializer(serializers.ModelSerializer):
    """
    Base serializer used by every app.

    * timestamps and "who did it" fields (created_by, marked_by ...) are read-only
      and filled in by the viewset,
    * every FK gets a ``<name>_label`` and every choice field a ``<name>_display``
      so the portal can render tables without extra requests.
    """

    def get_fields(self):
        fields = super().get_fields()
        for name in ("created_at", "updated_at", *AUTO_USER_FIELDS):
            if name in fields:
                fields[name].read_only = True
        view = self.context.get("view")
        owner = getattr(view, "owner_field", None)
        if owner and owner in fields:
            fields[owner].required = False
        scope = current_scope()
        if scope and not scope.is_super:
            for name in SUPER_ONLY_FIELDS:
                if name in fields:
                    fields[name].read_only = True
        for f in fields.values():
            _unscope_validators(getattr(f, "validators", []))
        return fields

    def get_validators(self):
        return _unscope_validators(list(super().get_validators()))

    def to_representation(self, instance):
        data = super().to_representation(instance)
        for f in instance._meta.concrete_fields:
            if f.is_relation:
                rel = getattr(instance, f.name, None) if getattr(instance, f.attname, None) else None
                data[f"{f.name}_label"] = str(rel) if rel is not None else None
            elif f.choices:
                data[f"{f.name}_display"] = getattr(instance, f"get_{f.name}_display")()
        for f in instance._meta.many_to_many:
            if f.name in data:
                data[f"{f.name}_labels"] = [str(o) for o in getattr(instance, f.name).all()]
        return data


class BranchSerializer(LabeledModelSerializer):
    class Meta:
        from .models import Branch
        model = Branch
        fields = "__all__"

    def to_representation(self, instance):
        data = super().to_representation(instance)
        from .branching import unscoped
        with unscoped():
            data["users_count"] = instance.users.filter(is_active=True).count()
        return data


class VisibleId(serializers.IntegerField):
    """An id of a row the current user may see (own branch / gender); anything else is rejected."""

    def __init__(self, model_label, **kwargs):
        self.model_label = model_label
        super().__init__(**kwargs)

    def to_internal_value(self, data):
        value = super().to_internal_value(data)
        from django.apps import apps
        if not apps.get_model(self.model_label).objects.filter(pk=value).exists():
            raise serializers.ValidationError("Not found.")
        return value
