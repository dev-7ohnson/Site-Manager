
from django.urls import path

from .views import (
    PayRateListCreateView,
    PayRateDetailView,
    PayrollPeriodListCreateView,
    PayrollPeriodDetailView,
    PayrollRecordListCreateView,
    PayrollRecordDetailView,
    PayrollApprovalView,
    PayrollComponentListCreateView,
    PayrollComponentDetailView,
    PayrollCalculationView,
    BulkPayrollGenerationView,
    BulkPayrollGenerationView,
    BulkPayrollComponentView,
)

urlpatterns = [
    # Pay rates
    path('rates/', PayRateListCreateView.as_view()),
    path('rates/<int:pk>/', PayRateDetailView.as_view()),

    # Payroll periods
    path('periods/', PayrollPeriodListCreateView.as_view()),
    path('periods/<int:pk>/', PayrollPeriodDetailView.as_view()),

    # Payroll records
    path('records/', PayrollRecordListCreateView.as_view()),
    path(
        'records/bulk-generate/',
        BulkPayrollGenerationView.as_view(),
        name='bulk-payroll-generation'
    ),
    path('records/<int:pk>/', PayrollRecordDetailView.as_view()),
    path('records/<int:pk>/approve/', PayrollApprovalView.as_view()),
    path(
        'records/<int:pk>/calculate/',
        PayrollCalculationView.as_view()
    ),

    # Payroll components
    path('components/', PayrollComponentListCreateView.as_view()),
    path('components/<int:pk>/', PayrollComponentDetailView.as_view()),

path(
    'components/bulk-apply/',
    BulkPayrollComponentView.as_view(),
    name='bulk-payroll-component'
),
]
