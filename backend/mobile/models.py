from django.conf import settings
from django.db import models

from core.models import TimeStamped


class MobileModule(TimeStamped):
    """
    A module the super admin switched on or off for the mobile app.

    Modules without a row follow the recommendation in ``mobile/modules.py``, so nothing has to be seeded.
    """

    key = models.CharField(max_length=80, unique=True)
    enabled = models.BooleanField()
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        ordering = ["key"]

    def __str__(self):
        return f"{self.key}: {'on' if self.enabled else 'off'}"
