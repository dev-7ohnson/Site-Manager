from django.contrib import admin

from django.contrib import admin

from .models import (
    AttendanceRecord,
    AttendanceBreak,
    LeaveRequest,
    AttendanceCorrection,
)


class AttendanceBreakInline(admin.TabularInline):
    model = AttendanceBreak
    extra = 0


@admin.register(AttendanceRecord)
class AttendanceRecordAdmin(admin.ModelAdmin):
    list_display = (
        'employee',
        'site',
        'attendance_date',
        'clock_in',
        'clock_out',
        'regular_hours',
        'overtime_hours',
        'status',
    )

    list_filter = ('status', 'attendance_date', 'site')
    search_fields = (
        'employee__first_name',
        'employee__last_name',
        'employee__employee_number',
    )

    inlines = [AttendanceBreakInline]


@admin.register(AttendanceBreak)
class AttendanceBreakAdmin(admin.ModelAdmin):
    list_display = (
        'attendance',
        'break_type',
        'break_start',
        'break_end',
    )

    list_filter = ('break_type',)


@admin.register(LeaveRequest)
class LeaveRequestAdmin(admin.ModelAdmin):
    list_display = (
        'employee',
        'leave_type',
        'start_date',
        'end_date',
        'status',
    )

    list_filter = ('leave_type', 'status')
    search_fields = (
        'employee__first_name',
        'employee__last_name',
    )


@admin.register(AttendanceCorrection)
class AttendanceCorrectionAdmin(admin.ModelAdmin):
    list_display = (
        'attendance',
        'requested_by',
        'status',
        'created_at',
    )

    list_filter = ('status',)

# Register your models here.
