from django.conf import settings
from django.db import models

from .branching import ScopedManager


class TimeStamped(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = ScopedManager()  # branch / gender row scoping (see core.branching)

    class Meta:
        abstract = True


class Branch(TimeStamped):
    """A campus of the institution. Only the super admin manages branches."""

    class CampusFor(models.TextChoices):
        BOTH = "both", "Baneen & Banaat (boys & girls)"
        MALE = "male", "Baneen (boys / men)"
        FEMALE = "female", "Banaat (girls / women)"

    name = models.CharField(max_length=120, unique=True)
    name_ur = models.CharField("Name (Urdu)", max_length=120, blank=True)
    code = models.CharField(max_length=20, unique=True, help_text="Short code, e.g. RRS or LHR-2")
    campus_for = models.CharField("Campus for", max_length=10, choices=CampusFor.choices, default=CampusFor.BOTH)
    description = models.TextField(blank=True, help_text="Shown on the public website's Campuses page")
    description_ur = models.TextField("Description (Urdu)", blank=True)
    photo = models.ImageField(upload_to="branches/", null=True, blank=True, help_text="Campus picture for the website")
    area = models.CharField("Location / area", max_length=120, blank=True, help_text="e.g. Shadbagh, Ravi Rayyan Sharif")
    area_ur = models.CharField("Location / area (Urdu)", max_length=120, blank=True)
    address = models.TextField(blank=True)
    address_ur = models.TextField("Address (Urdu)", blank=True)
    city = models.CharField(max_length=80, blank=True)
    city_ur = models.CharField("City (Urdu)", max_length=80, blank=True)
    phone = models.CharField(max_length=30, blank=True)
    email = models.EmailField(blank=True)
    office_hours = models.CharField(max_length=120, blank=True, help_text="e.g. Sat–Thu, 8:00 am – 2:00 pm")
    office_hours_ur = models.CharField("Office hours (Urdu)", max_length=120, blank=True)
    map_link = models.URLField("Google Maps link", max_length=500, blank=True,
                               help_text="Share link from Google Maps (Share → Copy link), used for “Get directions”")
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True,
                                   help_text="Map pin (optional): right-click the place in Google Maps and copy the numbers")
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    head = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+",
                             help_text="Principal / in-charge of this branch")
    is_active = models.BooleanField(default=True)
    show_on_website = models.BooleanField(default=True, help_text="List this campus on the public website")
    website_order = models.PositiveSmallIntegerField(default=0, help_text="Order on the website (smallest first)")

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "branches"

    def __str__(self):
        return self.name


class AuditLog(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    action = models.CharField(max_length=30)
    resource = models.CharField(max_length=60)
    object_id = models.CharField(max_length=40, blank=True)
    object_repr = models.CharField(max_length=255, blank=True)
    changes = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    objects = ScopedManager()

    class Meta:
        ordering = ["-timestamp"]

    def __str__(self):
        return f"{self.user} {self.action} {self.resource} #{self.object_id}"
