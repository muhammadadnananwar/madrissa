"""Fill the Urdu versions of the website content (cms/seed/urdu_content.json).

Additive and safe to re-run: only empty Urdu fields are filled, so text typed by editors is never overwritten.
It also tidies content that mixes both languages in one field: Urdu paragraphs move to the Urdu twin and
"(اردو)" asides are dropped from the English text, so the website can show one language at a time.

    python manage.py seed_urdu
"""
import json
import re
from pathlib import Path

from django.core.files import File
from django.core.management.base import BaseCommand
from django.db import transaction

from accounts.models import User
from cms import models as m
from communication.models import Event
from core.models import Branch

SEED = Path(__file__).resolve().parents[2] / "seed" / "urdu_content.json"
ART = SEED.parent / "programs"  # <code>.jpg English lettering, ur/<code>.jpg Urdu lettering
URDU = re.compile(r"[؀-ۿ]")
URDU_ASIDE = re.compile(r"\s*\([^()]*[؀-ۿ][^()]*\)")


def is_urdu(text):
    letters = [c for c in text if c.isalpha()]
    return bool(letters) and sum(1 for c in letters if URDU.match(c)) / len(letters) > 0.5


def merge(base, overlay):
    """Copy keys from overlay into base where base has nothing yet; lists of objects merge item by item."""
    if isinstance(base, dict) and isinstance(overlay, dict):
        for k, v in overlay.items():
            if isinstance(v, (dict, list)) and isinstance(base.get(k), type(v)) and not (isinstance(v, list) and v and isinstance(v[0], str)):
                merge(base[k], v)
            elif not base.get(k):
                base[k] = v
    elif isinstance(base, list) and isinstance(overlay, list):
        for b, o in zip(base, overlay):
            merge(b, o)
    return base


def fill(obj, values):
    changed = False
    for field, value in values.items():
        if not getattr(obj, field, None):
            setattr(obj, field, value)
            changed = True
    return changed


def correct(obj, old_values, values):
    """Urdu that an earlier seed got wrong -> the right text, only while the record still holds the old seeded text."""
    changed = False
    for field, old in old_values.items():
        if field in values and getattr(obj, field, None) == old:
            setattr(obj, field, values[field])
            changed = True
    return changed


def fee_note(p, notes):
    """Urdu twin of the seeded fee note inside the program's fee JSON."""
    fee = p.fee if isinstance(p.fee, dict) else None
    if not fee or fee.get("noteUr") or fee.get("note") not in notes:
        return False
    p.fee = {**fee, "noteUr": notes[fee["note"]]}
    return True


def split_mixed(obj):
    """English field holding Urdu paragraphs -> Urdu paragraphs go to <field>_ur (when empty), asides are removed."""
    changed = False
    for f in obj._meta.concrete_fields:
        twin = f"{f.name}_ur"
        value = getattr(obj, f.name)
        if f.name.endswith("_ur") or not isinstance(value, str) or not URDU.search(value) or not hasattr(obj, twin):
            continue
        paras = value.split("\n\n")
        english = [p for p in paras if not is_urdu(p)]
        urdu = [p for p in paras if is_urdu(p)]
        if not english:
            continue  # a field written only in Urdu: leave it to the editor
        if urdu and not getattr(obj, twin):
            setattr(obj, twin, "\n\n".join(urdu))
        cleaned = URDU_ASIDE.sub("", "\n\n".join(english)).strip()
        if cleaned != value:
            setattr(obj, f.name, cleaned)
            changed = True
    return changed


def program_art(p):
    """Seeded program pictures: English lettering in image, Urdu lettering in image_ur (editors' uploads are kept)."""
    code = (p.code or "").lower()
    en, ur = ART / f"{code}.jpg", ART / "ur" / f"{code}.jpg"
    if p.image_ur or not ur.is_file():
        return False
    seeded = not p.image or re.fullmatch(rf"website/programs/{re.escape(code)}(_\w+)?\.jpg", p.image.name or "")
    if not seeded:
        return False
    with ur.open("rb") as fh:
        p.image_ur.save(f"{code}-ur.jpg", File(fh), save=False)
    if en.is_file():
        with en.open("rb") as fh:
            p.image.save(f"{code}.jpg", File(fh), save=False)
    return True


class Command(BaseCommand):
    help = "Fill empty Urdu versions of the website content and split mixed English/Urdu fields"

    @transaction.atomic
    def handle(self, *args, **options):
        data = json.loads(SEED.read_text(encoding="utf-8"))
        n = 0

        site = m.WebsiteSettings.objects.first()
        if site:
            overlay = data["settings"]
            for field, key in (("hero", "hero"), ("admission_banner", "admissionBanner"), ("stats", "stats"), ("about", "about"),
                               ("vice_chancellor", "viceChancellor"), ("leadership", "leadership"), ("why_choose", "whyChoose"),
                               ("campus_facilities", "campusFacilities"), ("societies", "societies"),
                               ("admissions", "admissions"), ("contact", "contact"), ("seo", "seo")):
                setattr(site, field, merge(getattr(site, field) or ({} if key not in ("stats", "leadership") else []), overlay.get(key, {})))
            fill(site, {**data.get("settingsFields", {}), "footer_text_ur": overlay.get("footerTextUr", "")})
            site.save()
            n += 1

        fixes = data.get("seedFixes", {})
        for code, values in data["branches"].items():
            b = Branch.objects.filter(code=code).first()
            if b and correct(b, fixes.get("branches", {}).get(code, {}), values) | fill(b, values):
                b.save()
                n += 1
        for username, name in data["principals"].items():
            n += User._base_manager.filter(username=username, name_arabic="").update(name_arabic=name)

        for code, values in data["departments"].items():
            for d in m.Department.objects.filter(code=code):
                if split_mixed(d) | fill(d, values):
                    d.save()
                    n += 1
        reqs = data["programRequirementsUr"]
        for p in m.Program.objects.all():
            values = dict(data["programs"].get(p.code, {}))
            if len(p.admission_requirements or []) == len(reqs):
                values["admission_requirements_ur"] = reqs
            if split_mixed(p) | fill(p, values) | program_art(p) | fee_note(p, data.get("programFeeNoteUr", {})):
                p.save()
                n += 1

        keyed = [(m.News, "slug", "news"), (m.Announcement, "title", "announcements"), (m.CalendarItem, "title", "calendar"),
                 (m.GalleryItem, "title", "gallery"), (m.Document, "title", "documents"), (m.MeritList, "title", "meritLists"),
                 (m.Testimonial, "program", "testimonials"), (m.Faq, "question", "faqs"), (m.Page, "slug", "pages"),
                 (Event, "slug", "events")]
        for model, key, section in keyed:
            table = data.get(section, {})
            for obj in model.objects.all():
                values = dict(table.get(getattr(obj, key), {}))
                if model is m.GalleryItem and obj.description.startswith("Illustration"):
                    values["description_ur"] = data["galleryDescriptionUr"]
                if split_mixed(obj) | fill(obj, values):
                    obj.save()
                    n += 1
        self.stdout.write(self.style.SUCCESS(f"Urdu website content filled ({n} records updated)."))
