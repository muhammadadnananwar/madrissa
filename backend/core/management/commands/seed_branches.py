"""
Demo data for five branches, added on top of existing data (nothing is deleted).

    python manage.py seed_branches

* Main Campus (your existing data) + a female administrator ("nazima") for its Banaat section.
* Four more campuses (see CAMPUSES): staff, sections, students, parents, timetable,
  attendance, hifz records and fee invoices for each.

Safe to run again: anything that already exists is left as it is.
Every demo login uses the password ``madrasa123``. All campus details are sample data.
"""
import random
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.files import File
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from academics.models import AcademicYear, ClassLevel, Room, Section, Subject, TeacherAssignment, TimeSlot, TimetableEntry
from accounts.models import User
from attendance.models import StudentAttendance
from core.branching import assign_unbranched
from core.models import Branch
from core.roles import R
from hifz.models import HifzRecord
from people.models import Employee, Guardian, Student

PASSWORD = "madrasa123"
SCENES = Path(settings.BASE_DIR) / "cms" / "seed" / "scenes"
BOYS = ["Abdur Rahman", "Ibrahim", "Ismail", "Zakariya", "Musa", "Haroon", "Talha", "Zaid"]
GIRLS = ["Aisha", "Hafsa", "Ruqayyah", "Zainab", "Fatimah", "Khadijah", "Sumayyah", "Maryam"]
FATHERS = ["Abdullah", "Muhammad Ilyas", "Ghulam Rasool", "Noor Ahmad", "Abdul Qadir", "Shafiq", "Bashir", "Rafiq"]
SURNAMES = ["Qureshi", "Ansari", "Siddiqui", "Farooqi", "Chaudhry", "Malik", "Butt", "Mirza"]

MAIN_DETAILS = dict(
    campus_for="both", area="Ravi Rayyan Sharif", city="Lahore", website_order=1, photo="hero.jpg",
    office_hours="Sat–Thu, 7:30 am – 2:00 pm",
    description="The main campus of the University: Hifz, Nazra, Dars-e-Nizami and modern education for boys, the Alimah "
                "course for girls in a separate section, the Jamia Masjid, library and boarding house (Dar-ul-Iqama).")

# One entry per extra campus. "for": male / female / both. Sections: (name, class level department code, gender).
# Staff: (role, username, first, last, gender, designation, kind).
CAMPUSES = [
    dict(code="BNT", name="Banaat Campus", slug="bnt", campus_for="female", city="Lahore", area="Shadbagh",
         address="Shadbagh, Lahore", phone="042-0000000", photo="gallery-arcade.jpg", order=2,
         office_hours="Sat–Thu, 8:00 am – 1:30 pm",
         description="A separate campus for girls with female teachers only: Hifz-ul-Quran and the Alimah course in a "
                     "secure, purdah-observing environment.",
         sections=[("Banaat Halqa", "HFZ", "female"), ("Banaat A", "ALM", "female")],
         staff=[(R.PRINCIPAL, "principal.bnt", "Khadijah", "Noor", "female", "Mudeera (Principal)", "administrative"),
                (R.ADMIN, "nazima.bnt", "Rabia", "Anwar", "female", "Nazima (Administrator)", "administrative"),
                (R.ACCOUNTANT, "accountant.bnt", "Saima", "Rafiq", "female", "Accountant", "administrative"),
                (R.TEACHER, "ustadha.bnt", "Sumayyah", "Iqbal", "female", "Ustadha — Hifz", "teaching"),
                (R.TEACHER, "ustadha.amina", "Amina", "Tariq", "female", "Ustadha — Alimah Course", "teaching")]),
    dict(code="GLB", name="Gulberg Campus", slug="glb", campus_for="male", city="Lahore", area="Gulberg III",
         address="Main Boulevard, Gulberg III, Lahore", phone="042-1111111", photo="facility-classroom.jpg", order=3,
         office_hours="Sat–Thu, 7:30 am – 1:30 pm",
         description="A city campus for boys: Hifz-ul-Quran with Tajweed in the morning and Dars-e-Nizami (Darja Oola) "
                     "alongside school, close to the city centre.",
         sections=[("Gulberg Hifz", "HFZ", "male"), ("Gulberg Oola", "DRS", "male")],
         staff=[(R.PRINCIPAL, "principal.glb", "Abdul Hameed", "Chishti", "male", "Mohtamim (Principal)", "administrative"),
                (R.ADMIN, "nazim.glb", "Waqas", "Akram", "male", "Nazim (Administrator)", "administrative"),
                (R.ACCOUNTANT, "accountant.glb", "Imtiaz", "Hussain", "male", "Accountant", "administrative"),
                (R.TEACHER, "qari.glb", "Qari Shoaib", "Raza", "male", "Ustadh — Hifz", "teaching"),
                (R.TEACHER, "ustadh.glb", "Hafiz Usama", "Javed", "male", "Ustadh — Dars-e-Nizami", "teaching")]),
    dict(code="FSD", name="Faisalabad Campus", slug="fsd", campus_for="both", city="Faisalabad", area="Peoples Colony",
         address="Peoples Colony No. 1, Faisalabad", phone="041-2222222", photo="gallery-masjid.jpg", order=4,
         office_hours="Sat–Thu, 8:00 am – 2:00 pm",
         description="Separate Baneen and Banaat wings under one administration: Hifz for boys, Nazra & Qaida for girls, "
                     "each taught by teachers of their own gender.",
         sections=[("Baneen Hifz", "HFZ", "male"), ("Banaat Nazra", "NZR", "female")],
         staff=[(R.PRINCIPAL, "principal.fsd", "Muhammad", "Zubair", "male", "Mohtamim (Principal)", "administrative"),
                (R.ADMIN, "nazima.fsd", "Nusrat", "Parveen", "female", "Nazima (Banaat wing)", "administrative"),
                (R.ACCOUNTANT, "accountant.fsd", "Kashif", "Mehmood", "male", "Accountant", "administrative"),
                (R.TEACHER, "qari.fsd", "Qari Abdul", "Wahid", "male", "Ustadh — Hifz", "teaching"),
                (R.TEACHER, "ustadha.fsd", "Asma", "Bibi", "female", "Ustadha — Nazra & Qaida", "teaching")]),
    dict(code="SKP", name="Sheikhupura Campus", slug="skp", campus_for="female", city="Sheikhupura", area="Civil Lines",
         address="Civil Lines, Sheikhupura", phone="056-3333333", photo="facility-library.jpg", order=5,
         office_hours="Sat–Thu, 8:00 am – 1:00 pm",
         description="A girls' campus offering Tarjuma-tul-Quran and the Alimah course, with a women's library and "
                     "weekend classes for working women.",
         sections=[("Banaat Alimah", "ALM", "female"), ("Banaat Hifz", "HFZ", "female")],
         staff=[(R.PRINCIPAL, "principal.skp", "Farhat", "Jabeen", "female", "Mudeera (Principal)", "administrative"),
                (R.ADMIN, "nazima.skp", "Shazia", "Kausar", "female", "Nazima (Administrator)", "administrative"),
                (R.ACCOUNTANT, "accountant.skp", "Uzma", "Naz", "female", "Accountant", "administrative"),
                (R.TEACHER, "ustadha.skp", "Hafiza Iqra", "Saleem", "female", "Ustadha — Alimah Course", "teaching"),
                (R.TEACHER, "qaria.skp", "Qaria Bushra", "Ali", "female", "Ustadha — Hifz", "teaching")]),
]


class Command(BaseCommand):
    help = "Add demo branches (Main Campus + four more) with their data, without deleting anything"

    def handle(self, *args, **opts):
        random.seed(11)
        self.created = []
        self.year = AcademicYear.current()
        if not self.year or not ClassLevel._base_manager.exists():
            self.stdout.write(self.style.WARNING("No academic year / class levels yet: run seed_demo first."))
            return
        with transaction.atomic():
            self.main_campus()
            for spec in CAMPUSES:
                self.campus(spec)
        self.stdout.write(self.style.SUCCESS(f"Branch demo data ready: {Branch._base_manager.count()} branches."))
        if self.created:
            self.stdout.write(f"New logins (password: {PASSWORD}):")
            for line in self.created:
                self.stdout.write(f"  {line}")
        else:
            self.stdout.write("Nothing new: the demo branches were already there.")

    # ----------------------------------------------------------------- helpers
    def user(self, username, role, first, last, gender, branch, **extra):
        u = User._base_manager.filter(username=username).first()
        if u:
            return u
        u = User(username=username, role=role, first_name=first, last_name=last, gender=gender, branch=branch,
                 email=f"{username}@madrasa.local", **extra)
        u.set_password(PASSWORD)
        u.save()
        self.created.append(f"{u.get_role_display().split(' (')[0]:20} {username:18} {branch.name}")
        return u

    def employee(self, user, number, designation, kind, **extra):
        Employee._base_manager.get_or_create(user=user, defaults={
            "employee_no": number, "designation": designation, "kind": kind, "joining_date": date(2021, 4, 1),
            "basic_salary": Decimal(extra.pop("salary", 50000)), **extra})

    def school_days(self, n):
        d, out = timezone.localdate(), []
        while len(out) < n:
            if d.weekday() != 4:  # Friday off
                out.append(d)
            d -= timedelta(days=1)
        return out

    def fill_details(self, branch, details):
        """Website details (text, picture): only blank fields are filled, so edits made in the portal stay."""
        details = dict(details)
        photo = details.pop("photo", None)
        changed = False
        for field, value in details.items():
            if getattr(branch, field) in ("", None, 0):
                setattr(branch, field, value)
                changed = True
        if photo and not branch.photo and (SCENES / photo).exists():
            with open(SCENES / photo, "rb") as fh:
                branch.photo.save(f"{branch.code.lower()}-{photo}", File(fh), save=False)
            changed = True
        if changed:
            branch.save()

    # ----------------------------------------------------------------- main campus
    def main_campus(self):
        main = Branch._base_manager.order_by("id").first() or Branch._base_manager.create(
            name="Main Campus", code="MAIN", city="Lahore", address="Ravi Rayyan Sharif")
        assign_unbranched(main)
        if not main.head_id:
            main.head = User._base_manager.filter(role=R.PRINCIPAL, branch=main).first()
        self.fill_details(main, MAIN_DETAILS)
        main.save()
        u = self.user("nazima", R.ADMIN, "Ayesha", "Siddiqa", "female", main, phone="03009990001")
        self.employee(u, "EMP-901", "Nazima (Banaat)", "administrative", salary=60000)

    # ----------------------------------------------------------------- other campuses
    def campus(self, spec):
        code, slug = spec["code"], spec["slug"]
        branch, _ = Branch._base_manager.get_or_create(code=code, defaults={
            "name": spec["name"], "campus_for": spec["campus_for"], "email": f"{slug}@madrasa.local"})
        self.fill_details(branch, {
            "city": spec["city"], "area": spec["area"], "address": spec["address"], "phone": spec["phone"],
            "office_hours": spec["office_hours"], "description": spec["description"], "website_order": spec["order"],
            "photo": spec["photo"]})

        # staff
        staff = {}
        for n, (role, username, first, last, gender, designation, kind) in enumerate(spec["staff"], start=1):
            u = self.user(username, role, first, last, gender, branch, phone=f"030{code_digits(code)}{n:05d}")
            self.employee(u, f"{code}-{n:03d}", designation, kind, salary=70000 if role == R.PRINCIPAL else 50000)
            staff.setdefault(role, []).append(u)
        if not branch.head_id:
            branch.head = staff[R.PRINCIPAL][0]
            branch.save()
        teachers, accountant = staff[R.TEACHER], staff[R.ACCOUNTANT][0]

        # rooms, sections, teaching, timetable
        slots = list(TimeSlot._base_manager.filter(branch__isnull=True, is_break=False).order_by("order")[:4])
        sections = []
        for i, (name, dept_code, gender) in enumerate(spec["sections"]):
            level = ClassLevel._base_manager.filter(department__code=dept_code).order_by("order").first()
            if not level:
                continue
            teacher = next((t for t in teachers if t.gender == gender), teachers[i % len(teachers)])
            room, _ = Room._base_manager.get_or_create(name=f"Hall {i + 1}", branch=branch,
                                                       defaults={"building": f"{spec['name']} Block", "capacity": 30})
            section, _ = Section._base_manager.get_or_create(
                branch=branch, name=name, academic_year=self.year,
                defaults={"class_level": level, "class_teacher": teacher, "room": room, "gender": gender})
            subjects = list(Subject._base_manager.filter(class_level=level))
            for subject in subjects:
                TeacherAssignment._base_manager.get_or_create(section=section, subject=subject, teacher=teacher)
            for day in range(6):
                for k, slot in enumerate(slots if subjects else []):
                    TimetableEntry._base_manager.get_or_create(
                        section=section, day=day, time_slot=slot,
                        defaults={"subject": subjects[(k + day) % len(subjects)], "teacher": teacher, "room": room})
            sections.append((section, teacher, dept_code == "HFZ"))

        # students & parents (4 per section; the first family of each section has a parent login)
        students = []
        for s_index, (section, teacher, is_hifz) in enumerate(sections):
            for k in range(4):
                i = s_index * 4 + k
                female = section.gender == "female"
                first, surname = (GIRLS if female else BOYS)[i % 8], SURNAMES[(i + len(code)) % 8]
                father = f"{FATHERS[i % 8]} {surname}"
                su = self.user(f"{slug}.student{i + 1}", R.STUDENT, first, surname, "female" if female else "male", branch,
                               father_name=father, phone=f"031{code_digits(code)}{i + 1:05d}",
                               date_of_birth=date(2010 + i % 6, 1 + i % 12, 3 + i))
                st = Student._base_manager.filter(user=su).first()
                if not st:
                    pu = None
                    if k == 0:
                        pu = self.user(f"{slug}.parent{s_index + 1}", R.PARENT, FATHERS[i % 8], surname, "male", branch,
                                       phone=f"033{code_digits(code)}{i + 1:05d}")
                    guardian = Guardian._base_manager.create(
                        user=pu, name=father, relation="father", branch=branch,
                        phone=pu.phone if pu else f"034{code_digits(code)}{i + 1:05d}",
                        occupation=random.choice(["Shopkeeper", "Teacher", "Engineer", "Farmer", "Driver"]))
                    st = Student._base_manager.create(
                        user=su, admission_no=f"{code}-{self.year.start_date.year}-{i + 1:03d}", roll_no=str(i + 1),
                        department=section.class_level.department, section=section, guardian=guardian,
                        admission_date=self.year.start_date, is_zakat_eligible=i in (2, 5),
                        blood_group=random.choice(["A+", "B+", "O+", "AB+"]))
                students.append((st, teacher, is_hifz))

        # attendance (last 10 school days) and hifz lessons (last 5)
        for d in self.school_days(10):
            for st, teacher, _ in students:
                StudentAttendance._base_manager.get_or_create(
                    student=st, date=d, subject=None,
                    defaults={"section": st.section, "marked_by": teacher,
                              "status": random.choices(["present", "absent", "late"], [88, 6, 6])[0]})
        hifz_students = [(st, t) for st, t, is_hifz in students if is_hifz]
        for n, d in enumerate(self.school_days(5)):
            for k, (st, teacher) in enumerate(hifz_students):
                HifzRecord._base_manager.get_or_create(student=st, date=d, program="hifz", defaults={
                    "teacher": teacher, "sabaq_surah": 78 + k % 30, "sabaq_from_ayah": 1 + n * 5, "sabaq_to_ayah": 5 + n * 5,
                    "sabaq_quality": random.choice(["excellent", "good", "good", "average"]),
                    "sabqi_juz": 30, "sabqi_quantity": "1/4 para", "sabqi_quality": "good",
                    "manzil_juz": "30", "manzil_quality": "good", "mistakes": random.randint(0, 3)})

        # this month's fee invoices from the shared fee structures
        from finance.services import generate_invoices
        today = timezone.localdate()
        made, _ = generate_invoices(period=today.replace(day=1), due_date=today.replace(day=10), frequencies=["monthly"],
                                    student_ids=[st.id for st, _, _ in students], created_by=accountant)
        if made:
            self.stdout.write(f"  {spec['name']}: {made} fee invoice(s) created")


def code_digits(code):
    """Two digits per campus code, so demo phone numbers stay unique."""
    return f"{sum(map(ord, code)) % 100:02d}"
