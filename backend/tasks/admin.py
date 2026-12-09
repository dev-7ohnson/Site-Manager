from django.contrib import admin

from django.contrib import admin
from .models import Task, TaskAssignment, TaskProgress


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = (
        'title',
        'project',
        'site',
        'priority',
        'status',
        'start_date',
        'due_date',
    )

    list_filter = ('status', 'priority', 'project')
    search_fields = ('title', 'description')


@admin.register(TaskAssignment)
class TaskAssignmentAdmin(admin.ModelAdmin):
    list_display = (
        'task',
        'employee',
        'assigned_by',
        'assigned_at',
        'is_active',
    )

    list_filter = ('is_active',)
    search_fields = (
        'task__title',
        'employee__first_name',
        'employee__last_name',
    )


@admin.register(TaskProgress)
class TaskProgressAdmin(admin.ModelAdmin):
    list_display = (
        'assignment',
        'progress_percentage',
        'hours_worked',
        'review_status',
        'submitted_at',
    )

    list_filter = ('review_status', 'submitted_at')
    search_fields = (
        'assignment__task__title',
        'assignment__employee__first_name',
    )

# Register your models here.
