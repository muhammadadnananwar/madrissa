"""
Demo data for multiple branches, added on top of existing data (nothing is deleted).

    python manage.py seed_branches

* Main Campus: a female administrator ("nazima") who sees the Banaat side there.
* Banaat Campus (BNT): female staff, two girls' sections, students, parents, timetable,
  attendance, hifz records and fee invoices.

Safe to run again: anything that already exists is left as it is.
Every demo login uses the password ``madrasa123``.
"""
import random
from datetime import date, timedelta
from decimal import Decimal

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
GIRLS = ["Aisha", "Hafsa", "Ruqayyah", "Zainab", "Fatimah", "Khadijah", "Sumayyah", "Maryam"]
FATHERS = ["Abdullah", "Abdur Rahman", "Muhammad Ilyas", "Ghulam Rasool", "Noor Ahmad", "Abdul Qadir", "Shafiq", "Bashir"]
SURNAMES = ["Qureshi", "Ansari", "Siddiqui", "Farooqi", "Chaudhry", "Malik", "Butt", "Mirza"]


class Command(BaseCommand):
    help = "Add demo branches (Main Campus + Banaat Campus) with their data, without deleting anything"

    def handle(self, *args, **opts):
        random.seed(11)
        self.created = []
        with transaction.atomic():
            self.main = self.main_campus()
            self.girls_campus()
        self.stdout.write(self.style.SUCCESS("Branch demo data ready."))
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
            return u, False
        u = User(username=username, role=role, first_name=first, last_name=last, gender=gender, branch=branch,
                 email=f"{username}@madrasa.local", **extra)
        u.set_password(PASSWORD)
        u.save()
        self.created.append(f"{u.get_role_display().split(' (')[0]:22} {username:18} {branch.name}")
        return u, True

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

    # ----------------------------------------------------------------- main campus
    def main_campus(self):
        main = Branch._base_manager.order_by("id").first() or Branch._base_manager.create(
            name="Main Campus", code="MAIN", city="Lahore", address="Ravi Rayyan Sharif")
        assign_unbranched(main)
        if not main.head_id:
            main.head = User._base_manager.filter(role=R.PRINCIPAL, branch=main).first()
            main.save()
        u, _ = self.user("nazima", R.ADMIN, "Ayesha", "Siddiqa", "female", main, phone="03009990001")
        self.employee(u, "EMP-901", "Nazima (Banaat)", "administrative", salary=60000)
        return main

    # ----------------------------------------------------------------- girls' campus
    def girls_campus(self):
        year = AcademicYear.current()
        hifz_level = ClassLevel._base_manager.filter(department__code="HFZ").order_by("order").first()
        alimah_level = ClassLevel._base_manager.filter(department__code="ALM").order_by("order").first()
        if not (year and hifz_level and alimah_level):
            self.stdout.write(self.style.WARNING("Academic year / Hifz / Alimah class levels missing: run seed_demo first."))
            return

        girls, _ = Branch._base_manager.get_or_create(code="BNT", defaults={
            "name": "Banaat Campus", "city": "Lahore", "address": "Shadbagh, Lahore", "phone": "042-0000000",
            "email": "banaat@madrasa.local"})

        # staff
        head, _ = self.user("principal.bnt", R.PRINCIPAL, "Khadijah", "Noor", "female", girls, phone="03009990002")
        self.employee(head, "BNT-001", "Mudeera (Principal)", "administrative", salary=70000)
        admin, _ = self.user("nazima.bnt", R.ADMIN, "Rabia", "Anwar", "female", girls, phone="03009990004")
        self.employee(admin, "BNT-002", "Nazima (Administrator)", "administrative", salary=55000)
        accountant, _ = self.user("accountant.bnt", R.ACCOUNTANT, "Saima", "Rafiq", "female", girls, phone="03009990005")
        self.employee(accountant, "BNT-003", "Accountant", "administrative", salary=45000)
        t_hifz, _ = self.user("ustadha.bnt", R.TEACHER, "Sumayyah", "Iqbal", "female", girls, phone="03009990003")
        self.employee(t_hifz, "BNT-004", "Ustadha — Hifz", "teaching", department=hifz_level.department,
                      specialization="Hifz & Tajweed")
        t_alimah, _ = self.user("ustadha.amina", R.TEACHER, "Amina", "Tariq", "female", girls, phone="03009990006")
        self.employee(t_alimah, "BNT-005", "Ustadha — Alimah Course", "teaching", department=alimah_level.department,
                      specialization="Tafseer & Tarjuma")
        if not girls.head_id:
            girls.head = head
            girls.save()

        # rooms & sections
        hall1, _ = Room._base_manager.get_or_create(name="Hall 1", branch=girls,
                                                    defaults={"building": "Banaat Block", "capacity": 30})
        hall2, _ = Room._base_manager.get_or_create(name="Hall 2", branch=girls,
                                                    defaults={"building": "Banaat Block", "capacity": 30})
        sec_hifz, _ = Section._base_manager.get_or_create(
            branch=girls, name="Banaat Halqa", academic_year=year,
            defaults={"class_level": hifz_level, "class_teacher": t_hifz, "room": hall1, "gender": "female"})
        sec_alimah, _ = Section._base_manager.get_or_create(
            branch=girls, name="Banaat A", academic_year=year,
            defaults={"class_level": alimah_level, "class_teacher": t_alimah, "room": hall2, "gender": "female"})

        # teaching assignments & timetable
        hifz_subject = Subject._base_manager.filter(class_level=hifz_level).first()
        alimah_subjects = list(Subject._base_manager.filter(class_level=alimah_level))
        plan = [(sec_hifz, [hifz_subject], t_hifz, hall1), (sec_alimah, alimah_subjects, t_alimah, hall2)]
        slots = list(TimeSlot._base_manager.filter(branch__isnull=True, is_break=False).order_by("order")[:4])
        for section, subjects, teacher, room in plan:
            for subject in filter(None, subjects):
                TeacherAssignment._base_manager.get_or_create(section=section, subject=subject, teacher=teacher)
            if not subjects or not subjects[0]:
                continue
            for day in range(6):
                for i, slot in enumerate(slots):
                    TimetableEntry._base_manager.get_or_create(
                        section=section, day=day, time_slot=slot,
                        defaults={"subject": subjects[(i + day) % len(subjects)], "teacher": teacher, "room": room})

        # students & parents
        students = []
        for i in range(8):
            section = sec_hifz if i < 4 else sec_alimah
            first, father = GIRLS[i], f"{FATHERS[i]} {SURNAMES[i]}"
            su, new = self.user(f"bnt.student{i + 1}", R.STUDENT, first, SURNAMES[i], "female", girls,
                                father_name=father, phone=f"03129990{i + 1:03d}",
                                date_of_birth=date(2011 + i % 5, 1 + i, 3 + i))
            st = Student._base_manager.filter(user=su).first()
            if not st:
                pu = None
                if i < 3:  # the first three families get a parent login
                    pu, _ = self.user(f"bnt.parent{i + 1}", R.PARENT, FATHERS[i], SURNAMES[i], "male", girls,
                                      phone=f"03339990{i + 1:03d}")
                guardian = Guardian._base_manager.create(
                    user=pu, name=father, relation="father", phone=pu.phone if pu else f"03469990{i + 1:03d}", branch=girls,
                    occupation=random.choice(["Shopkeeper", "Teacher", "Engineer", "Farmer"]))
                st = Student._base_manager.create(
                    user=su, admission_no=f"BNT-{year.start_date.year}-{i + 1:03d}", roll_no=str(i + 1),
                    department=section.class_level.department, section=section, guardian=guardian,
                    admission_date=year.start_date, is_zakat_eligible=i in (2, 5),
                    blood_group=random.choice(["A+", "B+", "O+", "AB+"]))
            students.append(st)

        # attendance (last 10 school days) and hifz lessons (last 5)
        for d in self.school_days(10):
            for st in students:
                teacher = t_hifz if st.section_id == sec_hifz.id else t_alimah
                StudentAttendance._base_manager.get_or_create(
                    student=st, date=d, subject=None,
                    defaults={"section": st.section, "marked_by": teacher,
                              "status": random.choices(["present", "absent", "late"], [88, 6, 6])[0]})
        for n, d in enumerate(self.school_days(5)):
            for k, st in enumerate(s for s in students if s.section_id == sec_hifz.id):
                surah = 78 + k
                HifzRecord._base_manager.get_or_create(student=st, date=d, program="hifz", defaults={
                    "teacher": t_hifz, "sabaq_surah": surah, "sabaq_from_ayah": 1 + n * 5, "sabaq_to_ayah": 5 + n * 5,
                    "sabaq_quality": random.choice(["excellent", "good", "good", "average"]),
                    "sabqi_juz": 30, "sabqi_quantity": "1/4 para", "sabqi_quality": "good",
                    "manzil_juz": "30", "manzil_quality": "good", "mistakes": random.randint(0, 3)})

        # this month's fee invoices from the (shared) fee structures
        from finance.services import generate_invoices
        today = timezone.localdate()
        made, _ = generate_invoices(period=today.replace(day=1), due_date=today.replace(day=10),
                                    frequencies=["monthly"], student_ids=[s.id for s in students], created_by=accountant)
        if made:
            self.stdout.write(f"  {made} fee invoice(s) created for Banaat Campus")
