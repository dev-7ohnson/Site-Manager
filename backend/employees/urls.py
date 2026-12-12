
from django.urls import path

from .views import (
    JobCategoryListCreateView,
    JobCategoryDetailView,
    EmployeeListCreateView,
    EmployeeDetailView,
    EmployeeSiteAssignmentListCreateView,
    EmployeeSiteAssignmentDetailView,
)
from .account_views import (
    EmployeeCreateAccountView,
    EmployeeActivateAccountView, RegistrationCompanyListView,
)

from .account_views import (
    EmployeeSelfRegistrationView,
    PendingEmployeeRegistrationsView,
    ApproveEmployeeRegistrationView,
    ActivateEmployeeLoginView,
)

from .employee_portal_views import EmployeePortalDashboardView

urlpatterns = [
    # Job categories
    path(
        'categories/',
        JobCategoryListCreateView.as_view(),
        name='job-category-list-create'
    ),

    path(
        'categories/<int:pk>/',
        JobCategoryDetailView.as_view(),
        name='job-category-detail'
    ),

    # Employees
    path(
        '',
        EmployeeListCreateView.as_view(),
        name='employee-list-create'
    ),

    path(
        '<int:pk>/',
        EmployeeDetailView.as_view(),
        name='employee-detail'
    ),

    # Employee site assignments
    path(
        'assignments/',
        EmployeeSiteAssignmentListCreateView.as_view(),
        name='employee-assignment-list-create'
    ),

    path(
        'assignments/<int:pk>/',
        EmployeeSiteAssignmentDetailView.as_view(),
        name='employee-assignment-detail'
    ),
    path(
        "activate-account/",
        EmployeeActivateAccountView.as_view(),
        name="employee-activate-account"
    ),
    path(
        "<int:pk>/create-account/",
        EmployeeCreateAccountView.as_view(),
        name="employee-create-account"
    ),
    path(
        "self-register/",
        EmployeeSelfRegistrationView.as_view(),
        name="employee-self-register"
    ),
    path(
        "pending-registrations/",
        PendingEmployeeRegistrationsView.as_view(),
        name="pending-employee-registrations"
    ),
    path(
        "<int:pk>/approve-registration/",
        ApproveEmployeeRegistrationView.as_view(),
        name="approve-employee-registration"
    ),
    path(
        "registration-companies/",
        RegistrationCompanyListView.as_view(),
        name="registration-companies"
    ),
    path(
        "<int:pk>/activate-login/",
        ActivateEmployeeLoginView.as_view(),
        name="activate-employee-login"
    ),
    path(
        "portal/dashboard/",
        EmployeePortalDashboardView.as_view(),
        name="employee-portal-dashboard",
    ),
]
