from django.apps import AppConfig


class CoreConfig(AppConfig):
    name = "core"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self):
        from django.apps import apps
        from django.db.models.signals import pre_save

        from .branching import fill_branch, has_own_branch

        for model in apps.get_models():
            if has_own_branch(model):
                pre_save.connect(fill_branch, sender=model, dispatch_uid=f"fill_branch_{model._meta.label}")
