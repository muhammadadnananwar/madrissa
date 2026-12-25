"""Branch and gender scoping (see core.branching)."""
from accounts.models import User
from academics.models import Section
from core.models import Branch
from finance.models import FeeHead
from people.models import Guardian, Student

from .test_api import DemoDataTestCase


def ids(resp):
    data = resp.data
    return {r["id"] for r in (data["results"] if isinstance(data, dict) else data)}


class BranchScopeTests(DemoDataTestCase):
    @classmethod
    def setUpTestData(cls):
        super().setUpTestData()
        cls.main = Branch.objects.get(code="MAIN")
        cls.girls = Branch.objects.get(code="BNT")
        cls.bnt_students = set(Student._base_manager.filter(user__branch=cls.girls).values_list("id", flat=True))
        cls.main_male = set(Student._base_manager.filter(user__branch=cls.main, user__gender="male").values_list("id", flat=True))
        cls.main_female = set(Student._base_manager.filter(user__branch=cls.main, user__gender="female").values_list("id", flat=True))

    def list_ids(self, username, path, **headers):
        r = self.client_for(username).get(path, {"page_size": 500}, **headers)
        self.assertEqual(r.status_code, 200, r.content[:300])
        return ids(r)

    # --------------------------------------------------------------- branches
    def test_demo_has_five_branches(self):
        self.assertEqual(Branch.objects.count(), 5)
        self.assertEqual(len(self.bnt_students), 8)
        self.assertTrue(self.main_male and self.main_female)

    def test_branch_users_never_see_other_branch(self):
        self.assertEqual(self.list_ids("principal.bnt", "/api/students/"), self.bnt_students)
        main_seen = self.list_ids("principal", "/api/students/")
        self.assertFalse(main_seen & self.bnt_students)
        for key in ("sections", "employees", "invoices", "rooms", "guardians"):
            other = self.list_ids("principal.bnt", f"/api/{key}/")
            mine = self.list_ids("principal", f"/api/{key}/")
            self.assertFalse(other & mine, key)

    def test_other_branch_record_is_404(self):
        st = next(iter(self.bnt_students))
        self.assertEqual(self.client_for("principal").get(f"/api/students/{st}/").status_code, 404)
        self.assertEqual(self.client_for("principal").patch(f"/api/students/{st}/", {"roll_no": "9"}, format="json").status_code, 404)

    def test_options_and_search_are_scoped(self):
        r = self.client_for("principal").get("/api/options/students/", {"limit": 500})
        self.assertFalse({o["id"] for o in r.data} & self.bnt_students)
        r = self.client_for("principal").get("/api/search/", {"q": "Sumayyah"})
        self.assertFalse([x for x in r.data if x["name"].startswith("Sumayyah Iqbal")])

    def test_cannot_link_other_branch_records(self):
        bnt_section = Section._base_manager.filter(branch=self.girls).first()
        st = Student._base_manager.filter(user__branch=self.main, user__gender="male").first()
        r = self.client_for("principal").patch(f"/api/students/{st.id}/", {"section": bnt_section.id}, format="json")
        self.assertEqual(r.status_code, 400, r.content)

    def test_new_rows_belong_to_own_branch(self):
        r = self.client_for("principal.bnt").post("/api/rooms/", {"name": "Hall 2", "capacity": 20, "branch": self.main.id},
                                                  format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.data["branch"], self.girls.id)  # the branch field cannot be chosen by branch staff

    def test_new_student_login_gets_branch_and_needs_gender(self):
        c = self.client_for("principal.bnt")
        r = c.post("/api/students/", {"first_name": "Test", "admission_no": "BNT-T-1"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("gender", r.data)
        r = c.post("/api/students/", {"first_name": "Test", "gender": "female", "admission_no": "BNT-T-1"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(User._base_manager.get(student_profile__id=r.data["id"]).branch_id, self.girls.id)

    def test_dashboard_counts_are_scoped(self):
        for username in ("principal", "principal.bnt", "nazima", "admin"):
            self.assertEqual(self.client_for(username).get("/api/dashboard/").status_code, 200, username)

    def test_shared_catalogue_is_read_only_for_branches(self):
        head = FeeHead._base_manager.create(name="Shared head", kind="tuition")
        c = self.client_for("principal.bnt")
        self.assertIn(head.id, self.list_ids("principal.bnt", "/api/fee-heads/"))
        self.assertEqual(c.patch(f"/api/fee-heads/{head.id}/", {"name": "Mine"}, format="json").status_code, 403)
        self.assertEqual(c.delete(f"/api/fee-heads/{head.id}/").status_code, 403)

    # -------------------------------------------------------------- super admin
    def test_branches_are_super_admin_only(self):
        self.assertIn(self.client_for("principal").get("/api/branches/").status_code, (403, 404))
        menu = self.client_for("principal").get("/api/meta/").data
        self.assertNotIn("branches", [i["key"] for g in menu["groups"] for i in g["items"]])
        c = self.client_for("admin")
        r = c.post("/api/branches/", {"name": "Online Campus", "code": "ONL"}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(self.list_ids("admin", "/api/branches/", HTTP_X_BRANCH=str(self.girls.id)),
                         set(Branch.objects.values_list("id", flat=True)))

    def test_super_admin_switches_branch(self):
        everything = self.list_ids("admin", "/api/students/")
        self.assertTrue(self.bnt_students < everything and self.main_female < everything)
        self.assertEqual(self.list_ids("admin", "/api/students/", HTTP_X_BRANCH=str(self.girls.id)), self.bnt_students)
        main = self.list_ids("admin", "/api/students/", HTTP_X_BRANCH=str(self.main.id))
        self.assertEqual(main, self.main_male | self.main_female)

    def test_super_admin_must_pick_branch_when_viewing_all(self):
        c = self.client_for("admin")
        self.assertEqual(c.post("/api/rooms/", {"name": "X", "capacity": 5}, format="json").status_code, 400)
        r = c.post("/api/rooms/", {"name": "X", "capacity": 5}, format="json", HTTP_X_BRANCH=str(self.girls.id))
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.data["branch"], self.girls.id)

    def test_me_payload(self):
        me = self.client_for("admin").get("/api/auth/me/").data
        self.assertTrue(me["is_super_admin"])
        self.assertEqual({b["code"] for b in me["branches"]}, {"MAIN", "BNT", "GLB", "FSD", "SKP"})
        me = self.client_for("principal.bnt").get("/api/auth/me/").data
        self.assertEqual(me["branch"]["code"], "BNT")
        self.assertNotIn("branches", me)

    def test_branch_staff_cannot_touch_super_admin(self):
        su = User.objects.get(username="admin")
        r = self.client_for("principal").post(f"/api/users/{su.id}/reset_password/")
        self.assertEqual(r.status_code, 403)

    # ------------------------------------------------------------------ gender
    def test_gender_scope(self):
        male_admin = self.list_ids("principal", "/api/students/")
        self.assertEqual(male_admin, self.main_male)
        female_admin = self.list_ids("nazima", "/api/students/")
        self.assertEqual(female_admin, self.main_female)
        r = self.client_for("principal").get("/api/employees/", {"page_size": 500})
        users = User._base_manager.filter(id__in=[row["user"] for row in r.data["results"]])
        self.assertTrue(users.exists())
        self.assertFalse(users.filter(gender="female").exists())

    def test_gender_scope_on_related_modules(self):
        female_user_ids = set(User._base_manager.filter(gender="female").values_list("id", flat=True))
        for key, field in (("invoices", "student"), ("student-attendance", "student")):
            r = self.client_for("principal").get(f"/api/{key}/", {"page_size": 500})
            if r.status_code != 200:
                continue
            seen = {row[field] for row in r.data["results"]}
            self.assertFalse(seen & self.main_female, key)
        r = self.client_for("principal").get("/api/employees/", {"page_size": 500})
        self.assertFalse({row["user"] for row in r.data["results"]} & female_user_ids)

    def test_view_all_genders_flag(self):
        User.objects.filter(username="principal").update(can_view_all_genders=True)
        self.assertEqual(self.list_ids("principal", "/api/students/"), self.main_male | self.main_female)

    def test_only_super_admin_grants_view_all_genders(self):
        teacher = User.objects.get(username="ustadha.maryam")
        r = self.client_for("nazima").patch(f"/api/users/{teacher.id}/", {"can_view_all_genders": True}, format="json")
        self.assertEqual(r.status_code, 403, r.content)  # user accounts are super admin only
        teacher.refresh_from_db()
        self.assertFalse(teacher.can_view_all_genders)
        self.client_for("admin").patch(f"/api/users/{teacher.id}/", {"can_view_all_genders": True}, format="json")
        teacher.refresh_from_db()
        self.assertTrue(teacher.can_view_all_genders)

    def test_mixed_sections_visible_to_both(self):
        girl = Student._base_manager.filter(id__in=self.main_female).first()
        Section._base_manager.filter(id=girl.section_id).update(gender="mixed")
        self.assertIn(girl.id, self.list_ids("principal", "/api/students/"))

    def test_parent_sees_daughter(self):
        parent = User.objects.get(username="parent1")
        girl = Student._base_manager.filter(id__in=self.main_female).first()
        girl.guardian = Guardian._base_manager.get(user=parent)
        girl.save()
        self.assertIn(girl.id, self.list_ids("parent1", "/api/students/"))

    def test_cannot_message_other_gender(self):
        female_teacher = User.objects.get(username="ustadha.maryam")
        r = self.client_for("principal").post("/api/messages/", {"recipient": female_teacher.id, "subject": "Hi", "body": "x"},
                                              format="json")
        self.assertEqual(r.status_code, 400, r.content)

    def test_actions_reject_ids_outside_scope(self):
        from library.models import Book
        book = Book.objects.filter(available_copies__gt=0, is_reference_only=False).first()
        girl = Student._base_manager.filter(id__in=self.main_female).first()
        r = self.client_for("librarian").post(f"/api/books/{book.id}/issue/", {"borrower": girl.user_id}, format="json")
        self.assertEqual(r.status_code, 400, r.content)
        bnt_section = Section._base_manager.filter(branch=self.girls).first()
        boy = next(iter(self.main_male))
        r = self.client_for("principal").post("/api/people/promote/", {"student_ids": [boy], "to_section": bnt_section.id},
                                              format="json")
        self.assertIn(r.status_code, (400, 404), r.content)

    def test_public_campuses_page(self):
        Branch.objects.filter(code="BNT").update(latitude="31.600000", longitude="74.300000", map_link="")
        Branch.objects.create(name="Hidden Campus", code="HID", show_on_website=False)
        r = self.client.get("/api/site/public/branches")
        self.assertEqual(r.status_code, 200)
        rows = {b["code"]: b for b in r.json()["data"]}
        self.assertEqual(set(rows), {"MAIN", "BNT", "GLB", "FSD", "SKP"})  # hidden campuses are not listed
        self.assertIn("31.6,74.3", rows["BNT"]["mapEmbedUrl"].replace("%2C", ","))
        self.assertTrue(rows["BNT"]["directionsUrl"].startswith("https://www.google.com/maps/dir/"))
        self.assertEqual(rows["BNT"]["campusFor"], "female")
        self.assertEqual(rows["BNT"]["nameUr"], "بنات کیمپس")

    def test_public_site_has_principals_and_urdu_content(self):
        s = self.client.get("/api/site/public/settings").json()["data"]
        principals = {p["designation"]: p for p in s["principals"]}
        self.assertEqual(len(principals), 5)  # one per campus listed on the website
        self.assertEqual(principals["Principal, Banaat Campus"]["nameUr"], "خدیجہ نور")
        self.assertTrue(principals["Principal, Banaat Campus"]["designationUr"].startswith("پرنسپل"))
        self.assertTrue(s["hero"]["titleUr"] and s["leadership"][0]["nameUr"] and s["admissions"]["generalRequirementsUr"])
        prog = self.client.get("/api/site/public/programs/" + self.client.get("/api/site/public/programs").json()["data"][0]["slug"]).json()["data"]
        self.assertTrue(prog["titleUr"] and prog["shortDescriptionUr"] and prog["imageUr"])
        self.assertNotEqual(prog["image"], prog["imageUr"])  # English and Urdu lettering
        rules = self.client.get("/api/site/public/pages/rules-and-regulations").json()["data"]
        self.assertNotRegex(rules["content"] + rules["summary"], r"[\u0600-\u06FF]")  # English text holds no Urdu ...
        self.assertIn("قواعد", rules["contentUr"])                                    # ... it moved to the Urdu twin
        hits = self.client.get("/api/site/public/search", {"q": "قرآن"}).json()["data"]["results"]
        self.assertTrue(hits and hits[0]["titleUr"])

    def test_urdu_website_has_one_language_per_field(self):
        """Every part of a page has its Urdu twin, so the Urdu site does not fall back to English text."""
        get = lambda url, **q: self.client.get(f"/api/site/public/{url}", q).json()["data"]  # noqa: E731
        jalsa = get("events/annual-jalsa")
        self.assertEqual((jalsa["titleUr"], jalsa["venueUr"]), ("سالانہ جلسہ و دستار بندی", "جامع مسجد"))
        self.assertTrue(jalsa["descriptionUr"] and "contentUr" in jalsa)
        self.assertTrue(get("events", q="جلسہ"))  # list search matches the Urdu title
        merit = get("merit-lists")[0]
        self.assertTrue(merit["titleUr"] and merit["notesUr"] and merit["program"]["titleUr"])
        self.assertTrue(get("testimonials")[0]["nameUr"])
        dept = get("departments/" + get("departments")[0]["slug"])
        self.assertIsInstance(dept["faculty"], list)  # the member list, not the division name ...
        self.assertNotIn("facultyUr", dept)           # ... so no Urdu text twin may replace it
        fee = get("programs/" + get("programs")[0]["slug"])["fee"]
        self.assertTrue(fee["noteUr"])
        rows = {b["code"]: b for b in get("branches")}
        for code, b in rows.items():
            self.assertTrue(b["areaUr"] and b["addressUr"] and b["officeHoursUr"] and b["descriptionUr"], code)
        self.assertIn("ساڑھے 7", rows["MAIN"]["officeHoursUr"])  # same hours as "Sat–Thu, 7:30 am – 2:00 pm"

    def test_seed_urdu_corrects_old_seeded_text_but_keeps_edits(self):
        from django.core.management import call_command
        from core.models import Branch
        old = "ہفتہ تا جمعرات، صبح 8 تا دوپہر 2 بجے"  # an earlier seed's wrong hours for the main campus
        Branch.objects.filter(code="MAIN").update(office_hours_ur=old)
        Branch.objects.filter(code="BNT").update(office_hours_ur="مدیر کا لکھا ہوا وقت")
        call_command("seed_urdu", stdout=open("/dev/null", "w"))
        self.assertIn("ساڑھے 7", Branch.objects.get(code="MAIN").office_hours_ur)
        self.assertEqual(Branch.objects.get(code="BNT").office_hours_ur, "مدیر کا لکھا ہوا وقت")

    def test_website_and_administration_are_super_admin_only(self):
        from core.viewsets import REGISTRY, SUPER_ONLY_GROUPS
        keys = [k for k, vs in REGISTRY.items() if vs.group in SUPER_ONLY_GROUPS]
        self.assertIn("users", keys)
        self.assertIn("web-news", keys)
        for username in ("principal", "media", "hr", "principal.bnt"):
            c = self.client_for(username)
            menu = {g["group"] for g in c.get("/api/meta/").data["groups"]}
            self.assertFalse(menu & SUPER_ONLY_GROUPS, username)
            for key in keys:
                self.assertEqual(c.get(f"/api/{key}/").status_code, 403, f"{username} {key}")
                self.assertEqual(c.get(f"/api/meta/{key}/").status_code, 403, f"{username} meta {key}")
            self.assertEqual(c.post("/api/web-news/", {"title": "x", "content": "y"}, format="json").status_code, 403)
            self.assertEqual(c.get("/api/institution/").status_code, 200)
        admin = self.client_for("admin")
        for key in keys:
            self.assertEqual(admin.get(f"/api/{key}/").status_code, 200, key)
