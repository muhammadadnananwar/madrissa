"""
Branch + gender row scoping, applied automatically to every query made while
serving an authenticated ``/api/`` request.

How it works
------------
* ``BranchScopeMiddleware`` remembers the current request in a context variable.
* Every scoped model uses ``ScopedManager`` (via ``TimeStamped``), whose querysets
  add the branch / gender filter for the request's user (see ``RULES``).  The
  filter is applied when the queryset is created *or* first chained inside a
  request, so class-level querysets (``queryset = Student.objects.all()``) are
  scoped too.
* ``_base_manager`` stays unscoped: Django uses it for FK access, saves and
  cascading deletes, so internals keep working.
* Outside API requests (Django admin, management commands, migrations, the
  public website for anonymous visitors) nothing is filtered.

Who sees what
-------------
* Super admin (``role == super_admin`` or Django superuser): every branch, or the
  one picked in the portal header (sent as the ``X-Branch`` header). No gender limit.
* Everyone else: only their own branch (+ records shared by all branches).
* Staff are additionally limited to records of their own gender (records without
  a gender — fee heads, books, rooms … — and *mixed* sections are visible to both),
  unless the super admin ticked ``can_view_all_genders`` for them.
  Students and parents are not gender-limited: they only ever see their own /
  their children's records.
"""
import contextvars
from contextlib import contextmanager
from dataclasses import dataclass

from django.contrib.auth.models import UserManager
from django.db import models
from django.db.models import Q
from django.utils.functional import empty

_request = contextvars.ContextVar("scope_request", default=None)
_disabled = contextvars.ContextVar("scope_disabled", default=False)

SUPER_ADMIN = "super_admin"
STUDENT_SIDE = ("student", "parent")
NO_BRANCH = 0  # a user without a branch sees no branch-owned rows


@dataclass(frozen=True)
class Scope:
    user_id: int
    branch_id: int | None  # None = all branches (super admin only)
    gender: str | None     # None = all genders
    is_super: bool


def is_super_admin(user):
    return bool(user and user.is_authenticated and (user.is_superuser or user.role == SUPER_ADMIN))


def _build_scope(user, request):
    if is_super_admin(user):
        raw = (request.headers.get("X-Branch") or "").strip()
        return Scope(user.pk, int(raw) if raw.isdigit() else None, None, True)
    gender = None
    if user.role not in STUDENT_SIDE and not user.can_view_all_genders:
        gender = user.gender or "-"  # no gender set: only gender-neutral records
    return Scope(user.pk, user.branch_id or NO_BRANCH, gender, False)


def current_scope():
    """The scope of the API request being served, or None (= no filtering)."""
    if _disabled.get():
        return None
    request = _request.get()
    if request is None:
        return None
    user = request.__dict__.get("user")
    # Session auth is lazy; never force it here (that would query User -> recursion).
    if user is None or getattr(user, "_wrapped", None) is empty:
        return None
    if not user.is_authenticated:
        return None
    cached = request.__dict__.get("_branch_scope")
    if cached and cached.user_id == user.pk:
        return cached
    scope = _build_scope(user, request)
    request._branch_scope = scope
    return scope


@contextmanager
def unscoped():
    """Temporarily see every row (e.g. global uniqueness checks)."""
    token = _disabled.set(True)
    try:
        yield
    finally:
        _disabled.reset(token)


class BranchScopeMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        token = _request.set(request if request.path.startswith("/api/") else None)
        try:
            return self.get_response(request)
        finally:
            _request.reset(token)


# ----------------------------------------------------------------- rules
@dataclass(frozen=True)
class Rule:
    branch: str | None = None   # lookup path to the Branch FK ("branch", "student__user__branch")
    gender: str | None = None   # lookup path to a gender value ("male" / "female" / "mixed" / "")
    mixed: str | None = None    # lookup path to a section gender; "mixed" sections are visible to both
    shared: bool = False        # an empty branch means "shared by all branches"
    super_sees_all: bool = False  # ignore the header branch for super admins (Branch list itself)
    always: tuple = ()          # (field, value) rows visible to everyone (e.g. super admin accounts)


def own(shared=False, gender=None, mixed=None):
    """Model with its own ``branch`` column."""
    return Rule("branch", gender, mixed, shared)


def via_student(p="student__"):
    return Rule(f"{p}user__branch", f"{p}user__gender", f"{p}section__gender")


def via_user(p="user__", branch=None, shared=False):
    return Rule(branch or f"{p}branch", f"{p}gender", f"{p}student_profile__section__gender", shared)


def via_employee(p="employee__"):
    return Rule(f"{p}user__branch", f"{p}user__gender")


def via(branch, gender=None, mixed=None, shared=False):
    return Rule(branch, gender, mixed, shared)


def _course(p):
    return Rule(f"{p}course__branch", f"{p}course__section__gender")


RULES = {
    # core / accounts
    "core.Branch": Rule("id", super_sees_all=True),
    "core.AuditLog": via("user__branch"),
    # super admin accounts have no branch but stay visible (so people can message / reply to them)
    "accounts.User": Rule("branch", "gender", "student_profile__section__gender", always=("role", SUPER_ADMIN)),
    # academics (departments, class levels, subjects, academic years are institution-wide)
    "academics.Room": own(),
    "academics.Section": own(gender="gender"),
    "academics.TeacherAssignment": via("section__branch", "section__gender"),
    "academics.TimeSlot": own(shared=True),
    "academics.TimetableEntry": via("section__branch", "section__gender"),
    "academics.Holiday": own(shared=True),
    "academics.Syllabus": via("section__branch", "section__gender", shared=True),
    # attendance
    "attendance.StudentAttendance": via_student(),
    "attendance.StaffAttendance": via_employee(),
    "attendance.BiometricDevice": own(),
    "attendance.BiometricEnrollment": via_user(),
    "attendance.BiometricPunch": via("device__branch", "user__gender", "user__student_profile__section__gender", shared=True),
    # communication (notifications & messages are personal: own-user scoped already)
    "communication.Announcement": own(shared=True, gender="section__gender"),
    "communication.Event": own(shared=True),
    "communication.Complaint": own(gender="submitted_by__gender", mixed="submitted_by__student_profile__section__gender"),
    "communication.ParentMeeting": via_student(),
    # exams
    "exams.GradeScale": own(shared=True),
    "exams.Exam": own(),
    "exams.ExamPaper": via("exam__branch", "section__gender"),
    "exams.Mark": via_student(),
    "exams.Certificate": via_user("person__"),
    # finance
    "finance.FeeHead": own(shared=True),
    "finance.FeeStructure": own(shared=True),
    "finance.Concession": via_student(),
    "finance.Invoice": via_student(),
    "finance.InvoiceItem": via_student("invoice__student__"),
    "finance.Payment": via_student("invoice__student__"),
    "finance.Donor": own(),
    "finance.Donation": own(gender="sponsored_student__user__gender", mixed="sponsored_student__section__gender"),
    "finance.ExpenseCategory": own(shared=True),
    "finance.Expense": own(),
    "finance.OtherIncome": own(),
    "finance.Budget": own(),
    "finance.SalaryComponent": via_employee(),
    "finance.SalaryAdvance": via_employee(),
    "finance.Payslip": via_employee(),
    # hifz (Qaida lessons are reference data)
    "hifz.HifzRecord": via_student(),
    "hifz.JuzProgress": via_student(),
    "hifz.QaidaProgress": via_student(),
    "hifz.TarjumaProgress": via_student(),
    "hifz.QuranCompletion": via_student(),
    "hifz.ChecklistItem": own(shared=True),
    "hifz.StudentChecklist": via_student(),
    # hostel
    "hostel.Hostel": own(gender="gender"),
    "hostel.HostelRoom": via("hostel__branch", "hostel__gender"),
    "hostel.HostelAllocation": via_student(),
    "hostel.MessMenu": own(shared=True, gender="hostel__gender"),
    "hostel.GatePass": via_student(),
    "hostel.RollCall": via_student(),
    # inventory
    "inventory.Vendor": own(),
    "inventory.AssetCategory": own(shared=True),
    "inventory.Asset": own(),
    "inventory.StockItem": own(),
    "inventory.StockMovement": via("item__branch"),
    # leaves
    "leaves.LeaveType": own(shared=True),
    "leaves.LeaveRequest": via_user(),
    # library
    "library.BookCategory": own(shared=True),
    "library.Book": own(),
    "library.BookIssue": via_user("borrower__", branch="book__branch"),
    "library.BookReservation": via_user(branch="book__branch"),
    # live classes
    "liveclasses.LiveClass": own(gender="section__gender"),
    "liveclasses.LiveClassParticipant": via_user(branch="live_class__branch"),
    # LMS
    "lms.Course": own(gender="section__gender"),
    "lms.CourseEnrollment": via_user("student__", branch="course__branch"),
    "lms.Module": _course(""),
    "lms.Lesson": _course("module__"),
    "lms.LessonProgress": via_user("student__", branch="lesson__module__course__branch"),
    "lms.Assignment": _course(""),
    "lms.Submission": via_user("student__", branch="assignment__course__branch"),
    "lms.Quiz": _course(""),
    "lms.Question": _course("quiz__"),
    "lms.Choice": _course("question__quiz__"),
    "lms.QuizAttempt": via_user("student__", branch="quiz__course__branch"),
    "lms.AttemptAnswer": via_user("attempt__student__", branch="attempt__quiz__course__branch"),
    "lms.DiscussionThread": _course(""),
    "lms.DiscussionReply": _course("thread__"),
    "lms.Homework": via("section__branch", "section__gender"),
    # people
    "people.Guardian": own(),
    "people.Student": Rule("user__branch", "user__gender", "section__gender"),
    "people.Employee": Rule("user__branch", "user__gender"),
    "people.Qualification": via_user("person__"),
    "people.EmploymentHistory": via_employee(),
    "people.PersonDocument": via_user("person__"),
    "people.DisciplinaryRecord": via_user("person__"),
    "people.MedicalRecord": via_user("person__"),
    "people.Achievement": via_user("person__"),
    "people.StudentPromotion": via_student(),
    # applications from the website may arrive without a campus: shared until assigned
    "people.AdmissionApplication": own(shared=True, gender="gender"),
    "people.AdmissionDocument": via("application__branch", "application__gender", shared=True),
    "people.VisitorLog": own(gender="student__user__gender", mixed="student__section__gender"),
    # transport
    "transport.Vehicle": own(),
    "transport.Route": own(),
    "transport.RouteStop": via("route__branch"),
    "transport.TransportAssignment": via_user(branch="route__branch"),
}


def rule_for(model):
    return RULES.get(model._meta.label)


def scope_q(model, scope):
    """The Q filter for ``model`` under ``scope`` (None when nothing to filter)."""
    rule = rule_for(model)
    if rule is None or scope is None:
        return None
    q = Q()
    if rule.branch and scope.branch_id is not None and not (rule.super_sees_all and scope.is_super):
        bq = Q(**{rule.branch: scope.branch_id})
        if rule.shared:
            bq |= Q(**{f"{rule.branch}__isnull": True})
        q &= bq
    if rule.gender and scope.gender:
        g = rule.gender
        gq = Q(**{g: scope.gender}) | Q(**{g: ""}) | Q(**{f"{g}__isnull": True}) | Q(**{g: "mixed"})
        if rule.mixed:
            gq |= Q(**{rule.mixed: "mixed"})
        q &= gq
    if q and rule.always:
        q |= Q(**{rule.always[0]: rule.always[1]})
    return q or None


def has_own_branch(model):
    rule = rule_for(model)
    return bool(rule and rule.branch == "branch")


# ----------------------------------------------------------------- queryset / managers
class ScopedQuerySet(models.QuerySet):
    _scoped = False

    def _apply_scope(self):
        scope = current_scope()
        if scope is None:
            return self
        self._scoped = True  # before filtering: filter() chains again
        q = scope_q(self.model, scope)
        return self.filter(q) if q is not None else self

    def _chain(self):
        clone = super()._chain()
        return clone if clone._scoped else clone._apply_scope()

    def _clone(self):
        clone = super()._clone()
        clone._scoped = self._scoped
        return clone

    def select_for_update(self, nowait=False, skip_locked=False, of=(), no_key=False):
        # The scope filter may outer-join related tables; PostgreSQL can't lock those, and only
        # this table's rows need locking anyway (update_or_create / get_or_create use this).
        return super().select_for_update(nowait=nowait, skip_locked=skip_locked, of=of or ("self",), no_key=no_key)


class ScopedManager(models.Manager.from_queryset(ScopedQuerySet)):
    def get_queryset(self):
        return super().get_queryset()._apply_scope()


class ScopedUserManager(UserManager.from_queryset(ScopedQuerySet)):
    def get_queryset(self):
        return super().get_queryset()._apply_scope()


def branch_field(shared=False):
    help_text = ("Leave empty to share with all branches" if shared
                 else "Filled in automatically from the branch you are working in")
    return models.ForeignKey("core.Branch", null=True, blank=True, on_delete=models.PROTECT, related_name="+",
                             help_text=help_text)


def fill_branch(sender, instance, raw=False, **kwargs):
    """pre_save: new rows created during a request belong to the current branch."""
    if raw or instance.pk or getattr(instance, "branch_id", None) is not None:
        return
    scope = current_scope()
    if scope and scope.branch_id and has_own_branch(sender):
        if sender._meta.label == "accounts.User" and instance.role == SUPER_ADMIN:
            return
        instance.branch_id = scope.branch_id


def assign_unbranched(branch):
    """Put every user (except super admins) and every branch-owned row without a branch into ``branch``.
    Shareable catalogues keep an empty branch (= shared by all branches)."""
    from django.apps import apps
    from django.db.models import Q as _Q
    for model in apps.get_models():
        rule = rule_for(model)
        if not (rule and rule.branch == "branch"):
            continue
        qs = model._base_manager.filter(branch__isnull=True)
        if model._meta.label == "accounts.User":
            qs = qs.exclude(_Q(is_superuser=True) | _Q(role=SUPER_ADMIN))
        elif rule.shared:
            continue
        qs.update(branch=branch)
