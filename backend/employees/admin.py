from django.contrib import admin

from django.contrib import admin
from .models import (
    JobCategory,
    Employee,
    EmployeeSiteAssignment
)


@admin.register(JobCategory)
class JobCategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'company', 'created_at')
    list_filter = ('company',)
    search_fields = ('name',)


@admin.register(Employee)
class EmployeeAdmin(admin.ModelAdmin):
    list_display = (
        'employee_number',
        'first_name',
        'last_name',
        'company',
        'job_category',
        'employment_status',
    )

    list_filter = (
        'company',
        'job_category',
        'employment_status',
        'gender',
    )

    search_fields = (
        'employee_number',
        'first_name',
        'last_name',
        'national_id',
        'phone',
    )


@admin.register(EmployeeSiteAssignment)
class EmployeeSiteAssignmentAdmin(admin.ModelAdmin):
    list_display = (
        'employee',
        'site',
        'assigned_from',
        'assigned_until',
        'is_active',
    )

    list_filter = ('is_active', 'assigned_from')
    search_fields = (
        'employee__first_name',
        'employee__last_name',
        'site__name',
    )

# Register your models here.
