from django.db import models

from django.db import models
from django.core.exceptions import ValidationError

from employees.models import Employee, EmployeeSiteAssignment
from companies.models import CompanyMember
from projects.models import ConstructionSite


class AttendanceRecord(models.Model):

    ATTENDANCE_STATUS = [
        ('PRESENT', 'Present'),
        ('ABSENT', 'Absent'),
        ('LATE', 'Late'),
        ('HALF_DAY', 'Half Day'),
        ('ON_LEAVE', 'On Leave'),
        ('REST_DAY', 'Rest Day'),
    ]

    employee = models.ForeignKey(
        Employee,
        on_delete=models.PROTECT,
        related_name='attendance_records'
    )

    site = models.ForeignKey(
        ConstructionSite,
        on_delete=models.PROTECT,
        related_name='attendance_records'
    )

    assignment = models.ForeignKey(
        EmployeeSiteAssignment,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='attendance_records'
    )

    attendance_date = models.DateField()

    clock_in = models.DateTimeField(null=True, blank=True)
    clock_out = models.DateTimeField(null=True, blank=True)

    regular_hours = models.DecimalField(
        max_digits=7,
        decimal_places=2,
        default=0
    )

    overtime_hours = models.DecimalField(
        max_digits=7,
        decimal_places=2,
        default=0
    )

    status = models.CharField(
        max_length=20,
        choices=ATTENDANCE_STATUS,
        default='PRESENT'
    )

    remarks = models.TextField(blank=True)

    verified_by = models.ForeignKey(
        CompanyMember,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='verified_attendance_records'
    )

    verified_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-attendance_date']
        constraints = [
            models.UniqueConstraint(
                fields=['employee', 'attendance_date'],
                name='unique_employee_attendance_per_day'
            )
        ]

    def clean(self):
        super().clean()

        if self.employee_id and self.site_id:
            if self.employee.company_id != self.site.project.company_id:
                raise ValidationError(
                    'Employee and site must belong to the same company.'
                )

        if self.assignment_id:
            if self.assignment.employee_id != self.employee_id:
                raise ValidationError({
                    'assignment': 'Assignment must belong to this employee.'
                })

            if self.assignment.site_id != self.site_id:
                raise ValidationError({
                    'assignment': 'Assignment must belong to this site.'
                })

        if self.clock_in and self.clock_out:
            if self.clock_out <= self.clock_in:
                raise ValidationError({
                    'clock_out': 'Clock-out must be after clock-in.'
                })

        if self.verified_by_id and self.employee_id:
            if self.verified_by.company_id != self.employee.company_id:
                raise ValidationError({
                    'verified_by': 'Verifier must belong to the employee company.'
                })

        if self.regular_hours < 0 or self.overtime_hours < 0:
            raise ValidationError(
                'Working hours cannot be negative.'
            )

    def __str__(self):
        return f"{self.employee.full_name} - {self.attendance_date}"


class AttendanceBreak(models.Model):

    BREAK_TYPES = [
        ('LUNCH', 'Lunch'),
        ('TEA', 'Tea Break'),
        ('REST', 'Rest Break'),
        ('OTHER', 'Other'),
    ]

    attendance = models.ForeignKey(
        AttendanceRecord,
        on_delete=models.CASCADE,
        related_name='breaks'
    )

    break_type = models.CharField(
        max_length=20,
        choices=BREAK_TYPES,
        default='LUNCH'
    )

    break_start = models.DateTimeField()
    break_end = models.DateTimeField(null=True, blank=True)

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def clean(self):
        super().clean()

        if self.break_end and self.break_start:
            if self.break_end <= self.break_start:
                raise ValidationError({
                    'break_end': 'Break end must be after break start.'
                })

        if self.attendance_id and self.break_start:
            if self.attendance.clock_in and self.break_start < self.attendance.clock_in:
                raise ValidationError(
                    'Break cannot begin before clock-in.'
                )

            if self.attendance.clock_out:
                if self.break_start > self.attendance.clock_out:
                    raise ValidationError(
                        'Break cannot begin after clock-out.'
                    )

                if self.break_end and self.break_end > self.attendance.clock_out:
                    raise ValidationError(
                        'Break cannot end after clock-out.'
                    )

    def __str__(self):
        return f"{self.break_type} - {self.attendance.employee.full_name}"


class LeaveRequest(models.Model):

    LEAVE_TYPES = [
        ('ANNUAL', 'Annual Leave'),
        ('SICK', 'Sick Leave'),
        ('COMPASSIONATE', 'Compassionate Leave'),
        ('UNPAID', 'Unpaid Leave'),
        ('MATERNITY', 'Maternity Leave'),
        ('PATERNITY', 'Paternity Leave'),
        ('OTHER', 'Other'),
    ]

    LEAVE_STATUS = [
        ('PENDING', 'Pending'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected'),
        ('CANCELLED', 'Cancelled'),
    ]

    employee = models.ForeignKey(
        Employee,
        on_delete=models.PROTECT,
        related_name='leave_requests'
    )

    leave_type = models.CharField(
        max_length=20,
        choices=LEAVE_TYPES
    )

    start_date = models.DateField()
    end_date = models.DateField()

    reason = models.TextField()

    status = models.CharField(
        max_length=20,
        choices=LEAVE_STATUS,
        default='PENDING'
    )

    reviewed_by = models.ForeignKey(
        CompanyMember,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_leave_requests'
    )

    reviewed_at = models.DateTimeField(null=True, blank=True)

    review_notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def clean(self):
        super().clean()

        if self.end_date and self.start_date:
            if self.end_date < self.start_date:
                raise ValidationError({
                    'end_date': 'Leave end date cannot be before start date.'
                })

        if self.reviewed_by_id and self.employee_id:
            if self.reviewed_by.company_id != self.employee.company_id:
                raise ValidationError({
                    'reviewed_by': 'Reviewer must belong to the employee company.'
                })

    def __str__(self):
        return f"{self.employee.full_name} - {self.leave_type}"


class AttendanceCorrection(models.Model):

    CORRECTION_STATUS = [
        ('PENDING', 'Pending'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected'),
    ]

    attendance = models.ForeignKey(
        AttendanceRecord,
        on_delete=models.PROTECT,
        related_name='correction_requests'
    )

    requested_by = models.ForeignKey(
        Employee,
        on_delete=models.PROTECT,
        related_name='attendance_corrections'
    )

    requested_clock_in = models.DateTimeField(
        null=True,
        blank=True
    )

    requested_clock_out = models.DateTimeField(
        null=True,
        blank=True
    )

    reason = models.TextField()

    status = models.CharField(
        max_length=20,
        choices=CORRECTION_STATUS,
        default='PENDING'
    )

    reviewed_by = models.ForeignKey(
        CompanyMember,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='attendance_corrections_reviewed'
    )

    reviewed_at = models.DateTimeField(null=True, blank=True)

    review_notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def clean(self):
        super().clean()

        if self.requested_by_id and self.attendance_id:
            if self.requested_by_id != self.attendance.employee_id:
                raise ValidationError(
                    'Only the employee concerned can request this correction.'
                )

        if self.requested_clock_in and self.requested_clock_out:
            if self.requested_clock_out <= self.requested_clock_in:
                raise ValidationError(
                    'Corrected clock-out must be after clock-in.'
                )

        if self.reviewed_by_id and self.attendance_id:
            if self.reviewed_by.company_id != self.attendance.employee.company_id:
                raise ValidationError(
                    'Reviewer must belong to the employee company.'
                )

    def __str__(self):
        return f"Correction - {self.attendance.employee.full_name}"

# Create your models here.
