"""Which modules a user gets in the mobile app, and what an app session may call."""
from rest_framework.exceptions import PermissionDenied

from core.roles import ADMINS, STAFF_ROLES, Role

from .models import MobileModule
from .modules import CORE_RESOURCES, CORE_ROUTES, catalogue


def switches():
    """The super admin's choices: {module key: on?}. Everything else follows the recommendation."""
    return dict(MobileModule.objects.values_list("key", "enabled"))


def modules_for(user):
    """Modules switched on for the app that the user's role may open."""
    chosen = switches()
    return [m for m in catalogue() if chosen.get(m.key, m.recommended) and m.available_to(user)]


def find_module(modules, link):
    """The module among ``modules`` that opens a portal link, e.g. "/m/payments?status=pending"."""
    path = (link or "").split("?")[0].rstrip("/")
    if path.startswith("/m/"):
        path = "/".join(path.split("/")[:3])  # "/m/students/12" -> "/m/students"
        own = next((m for m in modules if m.key == path[1:]), None)
        if own:
            return own
    return next((m for m in modules if path in m.links), None)


# ------------------------------------------------------------------ app sessions
class ModuleDisabled(PermissionDenied):
    def __init__(self):
        super().__init__({"code": "module_disabled",
                          "detail": "This module is not available in the mobile app. Please use the web portal."})


def endpoint(match):
    """(route relative to /api/, resource key or None) of a resolved URL."""
    view = getattr(match.func, "cls", None) or getattr(match.func, "view_class", None)
    return match.route.removeprefix("api/"), getattr(view, "resource_key", None)


def is_core(route, resource):
    return resource in CORE_RESOURCES if resource else route.startswith(CORE_ROUTES)


def check_access(user, match):
    """Refuse API calls that belong to modules the user does not have in the app."""
    route, resource = endpoint(match)
    if not is_core(route, resource) and not any(m.uses(route, resource) for m in modules_for(user)):
        raise ModuleDisabled()


# --------------------------------------------------------------------- dashboard
# Dashboard blocks and the modules they belong to (shown when any of them is on)
LIST_MODULES = {"unmarked_sections": {"attendance", "attendance-overview"}, "timetable_today": {"timetable"},
                "live_classes": {"live"}, "announcements": {"announcements"}, "events": {"calendar"}, "tasks": {"courses"}}
STUDENT_MODULES = {"attendance": "my-attendance", "dues": "fees", "juz_memorized": "quran", "quran": "quran"}


def app_dashboard(user, data):
    """The dashboard without the figures of modules that are switched off for the app."""
    modules = modules_for(user)
    keys = {m.key for m in modules}
    data["cards"] = [c for c in data["cards"] if not c["link"] or find_module(modules, c["link"])]
    data["lists"] = {k: v for k, v in data["lists"].items() if keys & LIST_MODULES.get(k, keys)}
    if "attendance-overview" not in keys:
        data["charts"].pop("attendance_7d", None)
    if "check-in" not in keys:
        data.pop("my_attendance", None)
    for student in [*data.get("children", []), *([data["student"]] if data.get("student") else [])]:
        for name, key in STUDENT_MODULES.items():
            if key not in keys:
                student[name] = None
    return data


# ---------------------------------------------------------------- settings page
def audience(module):
    """Who has the module, in short words for the settings page."""
    from accounts.models import User
    left = {r for r in Role if module.available_to(User(role=r))}
    if left == set(Role):
        return ["Everyone"]
    names = []
    for label, group in (("All staff", STAFF_ROLES), ("Management", ADMINS)):
        if left.issuperset(group):
            names.append(label)
            left -= set(group)
    return names + [r.label.split(" (")[0].split(" / ")[0] for r in Role if r in left]
