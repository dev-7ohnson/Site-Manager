
from django.urls import path

from .views import (
    ReportDefinitionListCreateView,
    ReportDefinitionDetailView,
    ReportGenerationListCreateView,
    ReportGenerationDetailView,
    ManagementReportDashboardView,
)

urlpatterns = [
    path("definitions/", ReportDefinitionListCreateView.as_view()),
    path("definitions/<int:pk>/", ReportDefinitionDetailView.as_view()),
    path("generate/", ReportGenerationListCreateView.as_view()),
    path("generate/<int:pk>/", ReportGenerationDetailView.as_view()),
    path(
        "dashboard/",
        ManagementReportDashboardView.as_view(),
        name="management-report-dashboard"
    ),
]
