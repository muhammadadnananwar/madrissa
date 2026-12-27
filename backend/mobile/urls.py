from django.urls import path

from . import views

urlpatterns = [
    path("mobile/modules/", views.MyModulesView.as_view()),
    path("mobile/settings/", views.ModuleSettingsView.as_view()),
    path("mobile/settings/reset/", views.ResetModulesView.as_view()),
]
