"""Mobile app: which modules people get, and that the super admin's switches are enforced by the API."""
from django.core.cache import cache
from django.urls import URLResolver, get_resolver
from rest_framework.test import APIClient

from accounts.models import User
from core.models import AuditLog
from core.viewsets import REMOVED_RESOURCES
from mobile.models import MobileModule
from mobile.modules import catalogue
from mobile.services import app_dashboard, is_core

from .test_api import DemoDataTestCase

# API the app deliberately does not offer (the screens were removed from the portal as well)
NOT_IN_APP = {"hostel/roll-call/", "invoice-items"}


class MobileTestCase(DemoDataTestCase):
    def login(self, username, client="mobile"):
        """A real login: force_authenticate would skip the token checks under test."""
        cache.clear()  # these tests sign in more often than the login rate limit allows
        c = APIClient()
        body = {"username": username, "password": "admin123" if username == "admin" else "madrasa123"}
        r = c.post("/api/auth/login/", {**body, **({"client": client} if client else {})}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        c.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")
        c.refresh = r.data["refresh"]
        return c

    def keys(self, username):
        return [m["key"] for m in self.login(username).get("/api/mobile/modules/").data["modules"]]

    def switch(self, **modules):
        r = self.client_for("admin").patch("/api/mobile/settings/", {"modules": modules}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        return r


class ModuleMenuTests(MobileTestCase):
    def test_recommended_modules_without_any_setup(self):
        self.assertFalse(MobileModule.objects.exists())
        student = self.keys("student1")
        for key in ("announcements", "messages", "timetable", "my-attendance", "leaves", "courses", "live", "quran", "results",
                    "fees", "library", "m/exam-papers", "m/gate-passes"):
            self.assertIn(key, student)
        teacher = self.keys("qari.yusuf")
        for key in ("attendance", "check-in", "quran", "marks", "m/payslips", "people"):
            self.assertIn(key, teacher)

    def test_office_work_is_off_until_switched_on(self):
        admin = self.keys("admin")
        for key in ("payroll", "generate-invoices", "promote", "biometric", "staff-attendance", "m/users", "m/web-news", "m/branches"):
            self.assertNotIn(key, admin)

    def test_roles_only_get_their_own_modules(self):
        student, teacher, admin = self.keys("student1"), self.keys("qari.yusuf"), self.keys("admin")
        for key in ("attendance", "marks", "finance", "defaulters", "check-in", "m/expenses"):
            self.assertNotIn(key, student)
        for key in ("fees", "my-attendance", "finance"):
            self.assertNotIn(key, teacher)
        for key in ("fees", "my-attendance"):  # personal student / parent screens
            self.assertNotIn(key, admin)
        self.assertIn("finance", admin)

    def test_switching_a_module_on_does_not_widen_anyones_role(self):
        self.switch(**{"payroll": True, "m/users": True, "m/branches": True})
        self.assertIn("payroll", self.keys("accountant"))
        self.assertIn("m/users", self.keys("admin"))
        self.assertIn("m/branches", self.keys("admin"))
        for username in ("student1", "parent1", "qari.yusuf"):
            for key in ("payroll", "m/users", "m/branches"):
                self.assertNotIn(key, self.keys(username), username)

    def test_labels_follow_the_role(self):
        label = lambda u: next(m["label"] for m in self.login(u).get("/api/mobile/modules/").data["modules"] if m["key"] == "people")  # noqa: E731
        self.assertEqual(label("student1"), "My record")
        self.assertEqual(label("qari.yusuf"), "Find people")


class EnforcementTests(MobileTestCase):
    def test_switched_off_module_is_refused_by_the_api(self):
        c = self.login("student1")
        self.assertEqual(c.get("/api/finance/my-fees/").status_code, 200)
        self.switch(fees=False)
        r = c.get("/api/finance/my-fees/")  # takes effect at once, without signing in again
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.data["code"], "module_disabled")
        self.assertNotIn("fees", self.keys("student1"))
        self.switch(fees=True)
        self.assertEqual(c.get("/api/finance/my-fees/").status_code, 200)

    def test_portal_is_not_affected(self):
        self.switch(fees=False, library=False, messages=False)
        c = self.login("student1", client=None)
        for url in ("/api/finance/my-fees/", "/api/books/", "/api/messages/", "/api/dashboard/"):
            self.assertEqual(c.get(url).status_code, 200, url)
        self.assertIn("Fee dues", [x["label"] for x in c.get("/api/dashboard/").data["cards"]])

    def test_generic_module_covers_reading_writing_and_actions(self):
        c = self.login("admin")
        self.assertEqual(c.get("/api/payslips/").status_code, 200)
        self.switch(**{"m/payslips": False})
        for r in (c.get("/api/payslips/"), c.post("/api/payslips/", {}, format="json"), c.post("/api/payslips/1/approve/"),
                  c.get("/api/payslips/export/"), c.get("/api/finance/payslips/1/print/")):
            self.assertEqual(r.status_code, 403)
        self.switch(payroll=True)  # payroll uses the same data: open again while either module is on
        self.assertEqual(c.get("/api/payslips/").status_code, 200)

    def test_another_roles_module_does_not_open_the_api(self):
        # "payments" serves both My fees (families) and the accountants' Fee payments, which is off by default
        self.assertEqual(self.login("parent1").get("/api/payments/").status_code, 200)
        self.assertEqual(self.login("accountant").get("/api/payments/").status_code, 403)

    def test_refreshed_session_is_still_an_app_session(self):
        self.switch(fees=False)
        c = self.login("student1")
        r = APIClient().post("/api/auth/refresh/", {"refresh": c.refresh}, format="json")
        self.assertEqual(r.status_code, 200)
        c.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")
        self.assertEqual(c.get("/api/finance/my-fees/").status_code, 403)

    def test_unknown_client_is_rejected(self):
        r = APIClient().post("/api/auth/login/", {"username": "student1", "password": "madrasa123", "client": "x"}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_essentials_work_with_every_module_off(self):
        self.switch(**{m.key: False for m in catalogue()})
        for username in ("student1", "parent1", "qari.yusuf", "admin"):
            c = self.login(username)
            self.assertEqual(c.get("/api/mobile/modules/").data["modules"], [])
            for url in ("/api/auth/me/", "/api/notifications/", "/api/notifications/unread_count/", "/api/dashboard/", "/api/institution/"):
                self.assertEqual(c.get(url).status_code, 200, f"{username} {url}")
            self.assertEqual(c.get("/api/messages/").status_code, 403)

    def test_every_api_route_belongs_to_a_module(self):
        """A new endpoint must be listed in mobile/modules.py, otherwise the app gets a 403 for it."""
        def walk(patterns, prefix=""):
            for p in patterns:
                if isinstance(p, URLResolver):
                    yield from walk(p.url_patterns, prefix + str(p.pattern))
                else:
                    yield prefix + str(p.pattern), getattr(p.callback, "cls", None) or getattr(p.callback, "view_class", None)
        missing = set()
        for route, view in walk(get_resolver().url_patterns):
            if not route.startswith("api/") or "public/" in route:
                continue
            route, resource = route.removeprefix("api/"), getattr(view, "resource_key", None)
            if resource in REMOVED_RESOURCES or (resource or route) in NOT_IN_APP or is_core(route, resource):
                continue
            if not any(m.uses(route, resource) for m in catalogue()):
                missing.add(resource or route)
        self.assertEqual(missing, set())


class DashboardTests(MobileTestCase):
    def test_app_home_hides_switched_off_modules(self):
        cards = lambda: [x["label"] for x in self.login("student1").get("/api/dashboard/").data["cards"]]  # noqa: E731
        self.assertIn("Fee dues", cards())
        self.switch(fees=False, announcements=False)
        self.assertNotIn("Fee dues", cards())
        student = self.login("student1").get("/api/dashboard/").data
        self.assertNotIn("announcements", student["lists"])
        self.assertIsNone(student["student"]["dues"])
        self.assertIsNotNone(student["student"]["quran"])
        parent = self.login("parent1").get("/api/dashboard/").data
        self.assertTrue(all(ch["dues"] is None for ch in parent["children"]))

    def test_every_card_of_the_app_home_can_be_opened(self):
        for username in ("admin", "principal", "coordinator", "accountant", "hr", "exams", "librarian", "warden", "qari.yusuf", "mufti"):
            c = self.login(username)
            modules = c.get("/api/mobile/modules/").data["modules"]
            links = {link for m in modules for link in m["links"]}
            for card in c.get("/api/dashboard/").data["cards"]:
                self.assertIn(card["link"].split("?")[0], links, f"{username}: {card['label']}")

    def test_portal_dashboard_is_complete(self):
        user = User.objects.get(username="student1")
        data = {"cards": [{"label": "Fee dues", "link": "/fees"}], "lists": {}, "charts": {}}
        self.switch(fees=False)
        self.assertEqual(app_dashboard(user, data)["cards"], [])
        self.assertIn("Active students", [x["label"] for x in self.login("admin", client=None).get("/api/dashboard/").data["cards"]])


class ModuleSettingsTests(MobileTestCase):
    def test_only_the_super_admin(self):
        for username in ("principal", "accountant", "qari.yusuf", "student1", "parent1"):
            c = self.client_for(username)
            self.assertEqual(c.get("/api/mobile/settings/").status_code, 403, username)
            self.assertEqual(c.patch("/api/mobile/settings/", {"modules": {"fees": False}}, format="json").status_code, 403, username)
            self.assertEqual(c.post("/api/mobile/settings/reset/").status_code, 403, username)
        self.assertFalse(MobileModule.objects.exists())
        self.assertEqual(APIClient().get("/api/mobile/settings/").status_code, 401)

    def test_change_and_reset(self):
        r = self.switch(fees=False, payroll=True)
        state = {m["key"]: m for g in r.data["groups"] for m in g["modules"]}
        self.assertFalse(state["fees"]["enabled"])
        self.assertTrue(state["fees"]["recommended"])
        self.assertTrue(state["payroll"]["enabled"])
        self.assertTrue(state["library"]["enabled"])  # untouched
        log = AuditLog.objects.filter(resource="mobile-modules").first()
        self.assertEqual(log.changes, {"fees": "off", "payroll": "on"})
        r = self.client_for("admin").post("/api/mobile/settings/reset/")
        self.assertTrue(all(m["enabled"] == m["recommended"] for g in r.data["groups"] for m in g["modules"]))

    def test_bad_input(self):
        c = self.client_for("admin")
        for body in ({"modules": {"nope": True}}, {"modules": {}}, {}, {"modules": {"fees": "maybe"}}, {"modules": ["fees"]}):
            self.assertEqual(c.patch("/api/mobile/settings/", body, format="json").status_code, 400, body)
        self.assertFalse(MobileModule.objects.exists())

    def test_catalogue_is_consistent(self):
        keys = [m.key for m in catalogue()]
        self.assertEqual(len(keys), len(set(keys)))
        groups = self.client_for("admin").get("/api/mobile/settings/").data["groups"]
        self.assertEqual(sum(len(g["modules"]) for g in groups), len(keys))
        for g in groups:
            for m in g["modules"]:
                self.assertTrue(m["audience"], m["key"])
                self.assertTrue(m["description"] or not m["recommended"], f"{m['key']} is recommended but has no description")


class MyAttendanceTests(MobileTestCase):
    def test_summary_counts_every_day(self):
        """The counters of "My attendance" agree with the register, not one per status."""
        data = self.login("student1").get("/api/attendance/mine/").data
        self.assertGreater(len(data["records"]), 2)
        self.assertEqual(sum(data["summary"].values()), len(data["records"]))
