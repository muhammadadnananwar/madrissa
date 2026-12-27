"""
Catalogue of the modules the mobile app can show.

* Feature modules are the portal's own pages (portal/src/lib/nav.ts); each has a native screen in the app.
* Every other portal screen is a generic resource module, "m/<resource key>", generated from the viewset REGISTRY.
  A resource added to the portal later therefore shows up in the super admin's list by itself, switched off.

``recommended`` is the state of a module until the super admin changes it (portal -> Mobile app). It is on for what
people do every day away from a desk, and off for set-up, bulk and record-keeping work that belongs on a computer.

``routes`` and ``resources`` list the API a module's screens use. App sessions can only call the API of modules that are
switched on and meant for the user's role (see mobile/services.py), so a new API route must be listed here - or in
CORE_ROUTES - before the app can use it. core/tests/test_mobile.py fails when one is forgotten.
"""
from dataclasses import dataclass, field
from functools import lru_cache
from importlib import import_module

from django.conf import settings

from core.roles import ACADEMIC, ALL, EXAM, FINANCE, HR, STAFF_ROLES, STUDENT_SIDE, STUDENT_VIEWERS, R, has_role, is_super_admin
from core.viewsets import REGISTRY, REMOVED_RESOURCES

TEACHING = ACADEMIC + [R.TEACHER]
PAYROLL = FINANCE + [R.HR_MANAGER]

# Groups in the order the app and the settings page show them
GROUP_ORDER = ["Communication", "Attendance & Leave", "Learning", "Exams & Results", "Fees & Finance", "HR & Payroll",
               "People & Records", "Services", "Admissions", "Academics", "Inventory & Assets", "Website", "Website CMS",
               "Administration"]

# Portal menu group -> app group (small groups are merged so the app's menu stays short)
RESOURCE_GROUPS = {
    "Overview": "Administration", "Leaves": "Attendance & Leave", "Attendance": "Attendance & Leave",
    "Learning (LMS)": "Learning", "Quran Programs": "Learning", "Examinations": "Exams & Results",
    "Finance & Accounts": "Fees & Finance", "Library": "Services", "Hostel": "Services", "Front Desk": "Services",
    "Dar-ul-Ifta": "Services", "Personal Records": "People & Records",
}

# API every signed-in app user needs, whatever modules are on: sign-in, own profile, notifications, form labels
CORE_ROUTES = ("health/", "auth/", "mobile/", "dashboard/", "institution/", "meta/", "options/", "people/my-children/")
CORE_RESOURCES = {"notifications"}


@dataclass(frozen=True)
class Module:
    key: str
    label: str
    group: str
    icon: str
    roles: object                                # role list or ALL; ignored when ``viewset`` decides
    recommended: bool = False
    description: str = ""
    links: tuple = ()                            # portal paths (menu, notifications, dashboard) this module can open
    routes: tuple = ()                           # API routes used, relative to /api/ (prefix match)
    resources: tuple = ()                        # resource keys used
    labels: dict = field(default_factory=dict)   # role -> wording for that role
    viewset: type | None = None

    def available_to(self, user):
        """Does the user's role have this module at all (same rules as the portal menu)?"""
        if self.viewset is not None:
            return self.viewset.in_menu(user)
        if self.roles == [R.SUPER_ADMIN]:
            return is_super_admin(user)
        if self.roles == STUDENT_SIDE:           # "my fees", "my attendance": personal screens, not for admins
            return user.role in STUDENT_SIDE
        return has_role(user, self.roles)

    def label_for(self, user):
        return self.labels.get(user.role, self.label)

    def uses(self, route, resource):
        return resource in self.resources if resource else route.startswith(self.routes)


SECTIONS = "academics/my-sections/"

FEATURES = [
    # ------------------------------------------------------------ Communication
    Module("announcements", "Notice board", "Communication", "megaphone", ALL, True,
           "Notices for the user's role and class. Staff who may post notices can do it from the app.",
           links=("/announcements", "/m/announcements"), routes=("communication/feed/",), resources=("announcements",)),
    Module("messages", "Messages", "Communication", "mail", ALL, True, "Private messages with attachments.",
           links=("/messages",), routes=("communication/recipients/",), resources=("messages",)),
    Module("calendar", "Calendar", "Communication", "calendar", ALL, True, "Events, holidays, exams and live classes.",
           links=("/calendar", "/m/events", "/m/holidays"), routes=("communication/calendar/",),
           resources=("events", "holidays", "web-calendar")),
    # ------------------------------------------------------- Attendance & Leave
    Module("attendance", "Mark attendance", "Attendance & Leave", "check", TEACHING + [R.HOSTEL_WARDEN], True,
           "Class register: mark students present, absent, late or on leave.", links=("/attendance",),
           routes=("attendance/sheet/", "attendance/bulk/", SECTIONS, "academics/sections/")),
    Module("my-attendance", "My attendance", "Attendance & Leave", "check", STUDENT_SIDE, True,
           "Attendance percentage and day-by-day history for students and parents.", links=("/attendance",),
           routes=("attendance/mine/",), labels={R.PARENT: "Children's attendance"}),
    Module("attendance-overview", "Today's overview", "Attendance & Leave", "dashboard", STUDENT_VIEWERS, True,
           "Which classes are marked today, and how many students and staff are present.",
           links=("/attendance/overview", "/attendance/staff"), routes=("attendance/overview/",)),
    Module("check-in", "My check-in", "Attendance & Leave", "clock", STAFF_ROLES, True,
           "Staff check in and out from the phone (with location, if allowed) and see their own days.",
           links=("/attendance/me",), routes=("attendance/staff/self/",), resources=("biometric-punches",)),
    Module("leaves", "Leaves", "Attendance & Leave", "calendar-off", ALL, True,
           "Apply for leave, check balances, and approve or reject requests.",
           links=("/leaves",), routes=("leaves/",), resources=("leave-requests", "leave-types")),
    Module("attendance-reports", "Attendance reports", "Attendance & Leave", "chart", STUDENT_VIEWERS + [R.TEACHER], False,
           "Percentages by class and the monthly register: wide tables, easier to read on a computer.",
           links=("/attendance/report",), routes=("attendance/report/", "attendance/register/", SECTIONS),
           resources=("student-attendance",)),
    Module("staff-attendance", "Staff attendance", "Attendance & Leave", "check-circle", HR + [R.ACADEMIC_COORDINATOR], False,
           "Mark the whole staff for a day. Office work, usually filled in by the biometric devices.",
           links=("/attendance/staff",), routes=("attendance/staff/sheet/", "attendance/staff/bulk/"), resources=("staff-attendance",)),
    Module("biometric", "Biometric devices", "Attendance & Leave", "id", HR + [R.ACADEMIC_COORDINATOR], False,
           "Status of the attendance machines. Setting them up needs the portal.",
           links=("/attendance/biometric",), routes=("biometric/",),
           resources=("biometric-devices", "biometric-enrollments", "biometric-punches")),
    # ----------------------------------------------------------------- Learning
    Module("timetable", "Timetable", "Learning", "clock", TEACHING + STUDENT_SIDE, True, "The week's periods, day by day.",
           links=("/timetable",), routes=("academics/timetable-view/", SECTIONS)),
    Module("courses", "Courses (LMS)", "Learning", "graduation", TEACHING + STUDENT_SIDE, True,
           "Lessons, assignments, quizzes and discussions. Teachers can grade from the app.",
           links=("/lms", "/lms/course", "/lms/quiz", "/lms/attempt"), routes=("lms/",),
           resources=("courses", "modules", "lessons", "assignments", "submissions", "quizzes", "questions", "choices",
                      "quiz-attempts", "discussion-threads", "discussion-replies", "course-enrollments")),
    Module("live", "Live classes", "Learning", "video", TEACHING + STUDENT_SIDE, True, "Join, start and schedule online classes.",
           links=("/live", "/live/room"), routes=("liveclasses/",), resources=("live-classes", "live-participants")),
    Module("quran", "Quran programs", "Learning", "quran", TEACHING + STUDENT_SIDE, True,
           "Daily sabaq, sabqi and manzil entry, and each student's Hifz, Nazra, Qaida and Tarjuma progress.",
           links=("/hifz",), routes=("hifz/", SECTIONS),
           resources=("hifz-records", "juz-progress", "qaida-progress", "tarjuma-progress", "khatm-register", "student-checklist",
                      "checklist-items", "qaida-lessons")),
    # ---------------------------------------------------------- Exams & Results
    Module("marks", "Marks entry", "Exams & Results", "edit", EXAM + [R.TEACHER], True, "Enter marks for a paper.",
           links=("/exams/marks",), routes=("exams/mine/", "exams/papers/"), resources=("marks",)),
    Module("results", "Results", "Exams & Results", "award", EXAM + [R.TEACHER, R.ADMISSION_OFFICER] + STUDENT_SIDE, True,
           "Report cards (with a PDF copy) and class results.", links=("/exams/results", "/exams/report-card"),
           routes=("exams/result/", "exams/report-card/", SECTIONS), resources=("exams",)),
    Module("promote", "Promote students", "Exams & Results", "trending", EXAM, False,
           "Move whole classes at the end of the year. A bulk change, best checked on a big screen.",
           links=("/promote",), routes=("people/promote/", "people/sections/", SECTIONS)),
    # ----------------------------------------------------------- Fees & Finance
    Module("fees", "My fees", "Fees & Finance", "receipt", STUDENT_SIDE, True,
           "Invoices, dues and receipts; send a payment proof from the phone.", links=("/fees",),
           routes=("finance/my-fees/", "finance/invoices/", "finance/payments/"), resources=("payments",)),
    Module("finance", "Finance dashboard", "Fees & Finance", "chart", FINANCE, True, "Income, expenses and funds at a glance (read only).",
           links=("/finance",), routes=("finance/summary/",)),
    Module("defaulters", "Fee defaulters", "Fees & Finance", "alert", FINANCE + [R.ACADEMIC_COORDINATOR], True,
           "Overdue fees, with one tap to call the guardian or send reminders.",
           links=("/finance/defaulters",), routes=("finance/defaulters/", SECTIONS)),
    Module("generate-invoices", "Generate invoices", "Fees & Finance", "receipt", FINANCE, False,
           "Create a month's invoices for whole classes. A bulk money action, best done in the office.",
           links=("/finance/invoices",), routes=("finance/generate-invoices/", "finance/apply-late-fees/", SECTIONS),
           resources=("departments",)),
    # ------------------------------------------------------------- HR & Payroll
    Module("payroll", "Payroll", "HR & Payroll", "wallet", PAYROLL, False,
           "Generate, approve and pay salaries. A bulk money action, best done in the office.",
           links=("/finance/payroll",), routes=("finance/payroll/", "finance/payslips/"), resources=("payslips",)),
    # --------------------------------------------------------- People & Records
    Module("people", "Find people", "People & Records", "users", ALL, True,
           "Staff look up a student or colleague and call them; students and parents see their own record.",
           links=("/person", "/m/students", "/m/employees"), routes=("search/", "directory/", "people/profile/"),
           labels={R.STUDENT: "My record", R.PARENT: "Children's records"}),
    # ----------------------------------------------------------------- Services
    Module("library", "Library", "Services", "book", ALL, True,
           "Search the catalogue, reserve books, see what is borrowed. Librarians issue and return.",
           links=("/library", "/m/books", "/m/book-issues", "/m/book-reservations"), routes=("library/",),
           resources=("books", "book-issues", "book-reservations")),
    # ----------------------------------------------------------- Administration
    Module("m/branches", "Branches", "Administration", "building", [R.SUPER_ADMIN], False, "Campuses of the institution.",
           links=("/m/branches",), resources=("branches",)),
]

# Resources that are part of a feature screen above: no separate module
EMBEDDED_RESOURCES = {"announcements", "events", "holidays", "books", "book-issues", "book-reservations"}

# Generic resource modules: anything not listed here is off until the super admin turns it on
RESOURCE_OVERRIDES = {
    "complaints": dict(recommended=True, description="Send a complaint or suggestion and follow the reply."),
    "parent-meetings": dict(recommended=True, description="Meetings between parents and teachers."),
    "exam-papers": dict(recommended=True, description="Exam dates, times and rooms."),
    "certificates": dict(recommended=True, description="Certificates and sanads, with a PDF copy.", routes=("exams/certificates/",)),
    "expenses": dict(recommended=True, description="Record an expense with a photo of the bill; management approves it."),
    "payslips": dict(recommended=True, description="Staff see their own payslips; accounts see everyone's.",
                     routes=("finance/payslips/",), links=("/payslips",)),
    "salary-advances": dict(recommended=True, description="Staff ask for an advance; accounts approve it."),
    "gate-passes": dict(recommended=True, description="Ask for, approve and check hostel outings at the gate."),
    "visitors": dict(recommended=True, description="Log visitors at the gate."),
    "fatwas": dict(recommended=True, description="The mufti reads and answers questions."),
    "invoices": dict(routes=("finance/invoices/", "finance/payments/")),
    "payments": dict(routes=("finance/payments/",)),
    "donations": dict(routes=("finance/donations/",)),
    "hostel-rooms": dict(label="Hostel rooms"),
    "hostel-allocations": dict(label="Hostel room allocations", routes=("hostel/occupancy/",)),
    "stock-items": dict(routes=("inventory/low-stock/",)),
}


def _resource_module(key, vs):
    extra = dict(RESOURCE_OVERRIDES.get(key, {}))
    label = extra.pop("label", None) or vs.label or vs.queryset.model._meta.verbose_name_plural.title()
    return Module(key=f"m/{key}", label=label, group=RESOURCE_GROUPS.get(vs.group, vs.group), icon=vs.icon, roles=None,
                  recommended=extra.pop("recommended", False), description=extra.pop("description", vs.description or ""),
                  links=(f"/m/{key}", *extra.pop("links", ())), resources=(key,), viewset=vs, **extra)


@lru_cache(maxsize=None)
def catalogue():
    """Every module, in display order."""
    import_module(settings.ROOT_URLCONF)  # makes sure all viewsets are registered
    found = FEATURES + [_resource_module(k, vs) for k, vs in REGISTRY.items()
                        if vs.menu and k not in REMOVED_RESOURCES and k not in EMBEDDED_RESOURCES]
    position = {m.key: i for i, m in enumerate(FEATURES)}
    rank = lambda m: GROUP_ORDER.index(m.group) if m.group in GROUP_ORDER else len(GROUP_ORDER)  # noqa: E731
    # inside a group: features first (as listed), then recommended resources, then the rest by name
    return tuple(sorted(found, key=lambda m: (rank(m), position.get(m.key, len(FEATURES)), not m.recommended, m.label.lower())))
