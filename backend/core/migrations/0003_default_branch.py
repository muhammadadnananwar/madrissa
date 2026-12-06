"""Create the first branch and put every existing user and record in it.

Catalogues that can be shared (fee heads, leave types, holidays …) keep an empty
branch, which means "shared by all branches". The super admin keeps no branch.
"""
from django.db import migrations

# models with their own branch column whose rows must belong to a branch
OWNED = [
    ("academics", "Room"),
    ("academics", "Section"),
    ("attendance", "BiometricDevice"),
    ("communication", "Complaint"),
    ("exams", "Exam"),
    ("finance", "Donor"),
    ("finance", "Donation"),
    ("finance", "Expense"),
    ("finance", "OtherIncome"),
    ("finance", "Budget"),
    ("hostel", "Hostel"),
    ("inventory", "Vendor"),
    ("inventory", "Asset"),
    ("inventory", "StockItem"),
    ("library", "Book"),
    ("liveclasses", "LiveClass"),
    ("lms", "Course"),
    ("people", "Guardian"),
    ("people", "VisitorLog"),
    ("transport", "Vehicle"),
    ("transport", "Route"),
    ("people", "AdmissionApplication"),  # existing applications belong to the existing campus
]


def forwards(apps, schema_editor):
    Branch = apps.get_model("core", "Branch")
    User = apps.get_model("accounts", "User")
    branch = Branch.objects.order_by("id").first() or Branch.objects.create(
        name="Main Campus", code="MAIN", city="Lahore", address="Ravi Rayyan Sharif")
    User.objects.filter(branch__isnull=True).exclude(is_superuser=True).exclude(role="super_admin").update(branch=branch)
    for app_label, model_name in OWNED:
        apps.get_model(app_label, model_name).objects.filter(branch__isnull=True).update(branch=branch)


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0002_branch"),
        ("academics", "0004_holiday_branch_room_branch_section_branch_and_more"),
        ("accounts", "0002_alter_user_managers_user_branch_and_more"),
        ("attendance", "0003_biometricdevice_branch"),
        ("communication", "0004_announcement_branch_complaint_branch_event_branch"),
        ("exams", "0003_exam_branch_gradescale_branch"),
        ("finance", "0003_alter_budget_unique_together_budget_branch_and_more"),
        ("hifz", "0004_checklistitem_branch"),
        ("hostel", "0002_hostel_branch_messmenu_branch"),
        ("inventory", "0002_asset_branch_assetcategory_branch_stockitem_branch_and_more"),
        ("leaves", "0002_leavetype_branch"),
        ("library", "0002_book_branch_bookcategory_branch"),
        ("liveclasses", "0002_liveclass_branch"),
        ("lms", "0002_course_branch"),
        ("people", "0004_admissionapplication_branch_guardian_branch_and_more"),
        ("transport", "0002_route_branch_vehicle_branch"),
    ]

    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
