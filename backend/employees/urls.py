
from django.urls import path

from .views import (
    JobCategoryListCreateView,
    JobCategoryDetailView,
    EmployeeListCreateView,
    EmployeeDetailView,
    EmployeeSiteAssignmentListCreateView,
    EmployeeSiteAssignmentDetailView,
)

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
]
