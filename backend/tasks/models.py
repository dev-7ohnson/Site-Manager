from django.db import models

from django.db import models
from django.core.exceptions import ValidationError

from companies.models import CompanyMember
from projects.models import Project, ConstructionSite
from employees.models import Employee


class Task(models.Model):

    PRIORITY_CHOICES = [
        ('LOW', 'Low'),
        ('MEDIUM', 'Medium'),
        ('HIGH', 'High'),
        ('URGENT', 'Urgent'),
    ]

    STATUS_CHOICES = [
        ('PENDING', 'Pending'),
        ('IN_PROGRESS', 'In Progress'),
        ('UNDER_REVIEW', 'Under Review'),
        ('COMPLETED', 'Completed'),
        ('CANCELLED', 'Cancelled'),
        ('ON_HOLD', 'On Hold'),
    ]

    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name='tasks'
    )

    site = models.ForeignKey(
        ConstructionSite,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='tasks'
    )

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)

    priority = models.CharField(
        max_length=20,
        choices=PRIORITY_CHOICES,
        default='MEDIUM'
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='PENDING'
    )

    start_date = models.DateField()
    due_date = models.DateField()

    estimated_hours = models.DecimalField(
        max_digits=8,
        decimal_places=2,
        default=0
    )

    created_by = models.ForeignKey(
        CompanyMember,
        on_delete=models.PROTECT,
        related_name='created_tasks'
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['due_date', '-priority']

    def clean(self):
        super().clean()

        if self.start_date and self.due_date:
            if self.due_date < self.start_date:
                raise ValidationError({
                    'due_date': 'The due date cannot be before the start date.'
                })

        if self.site_id and self.project_id:
            if self.site.project_id != self.project_id:
                raise ValidationError({
                    'site': 'The selected site must belong to this project.'
                })

        if self.created_by_id and self.project_id:
            if self.created_by.company_id != self.project.company_id:
                raise ValidationError({
                    'created_by': 'The task creator must belong to the project company.'
                })

    def __str__(self):
        return self.title


class TaskAssignment(models.Model):

    task = models.ForeignKey(
        Task,
        on_delete=models.CASCADE,
        related_name='assignments'
    )

    employee = models.ForeignKey(
        Employee,
        on_delete=models.CASCADE,
        related_name='task_assignments'
    )

    assigned_by = models.ForeignKey(
        CompanyMember,
        on_delete=models.PROTECT,
        related_name='task_assignments_created'
    )

    assigned_at = models.DateTimeField(auto_now_add=True)

    is_active = models.BooleanField(default=True)

    notes = models.TextField(blank=True)

    class Meta:
        ordering = ['-assigned_at']
        constraints = [
            models.UniqueConstraint(
                fields=['task', 'employee'],
                name='unique_employee_task_assignment'
            )
        ]

    def clean(self):
        super().clean()

        if self.task_id and self.employee_id:
            if self.task.project.company_id != self.employee.company_id:
                raise ValidationError(
                    'The employee must belong to the same company as the task.'
                )

        if self.assigned_by_id and self.task_id:
            if self.assigned_by.company_id != self.task.project.company_id:
                raise ValidationError(
                    'The person assigning the task must belong to the project company.'
                )

    def __str__(self):
        return f"{self.employee.full_name} - {self.task.title}"


class TaskProgress(models.Model):

    REVIEW_STATUS = [
        ('PENDING', 'Pending Review'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected'),
    ]

    assignment = models.ForeignKey(
        TaskAssignment,
        on_delete=models.CASCADE,
        related_name='progress_updates'
    )

    progress_percentage = models.PositiveSmallIntegerField()

    work_description = models.TextField()

    hours_worked = models.DecimalField(
        max_digits=7,
        decimal_places=2,
        default=0
    )

    review_status = models.CharField(
        max_length=20,
        choices=REVIEW_STATUS,
        default='PENDING'
    )

    submitted_at = models.DateTimeField(auto_now_add=True)

    reviewed_by = models.ForeignKey(
        CompanyMember,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='task_progress_reviews'
    )

    reviewed_at = models.DateTimeField(
        null=True,
        blank=True
    )

    review_notes = models.TextField(blank=True)

    class Meta:
        ordering = ['-submitted_at']

    def clean(self):
        super().clean()

        if self.progress_percentage > 100:
            raise ValidationError({
                'progress_percentage': 'Progress cannot exceed 100%.'
            })

        if self.hours_worked < 0:
            raise ValidationError({
                'hours_worked': 'Hours worked cannot be negative.'
            })

        if self.reviewed_by_id and self.assignment_id:
            if self.reviewed_by.company_id != self.assignment.task.project.company_id:
                raise ValidationError({
                    'reviewed_by': 'The reviewer must belong to the task company.'
                })

    def __str__(self):
        return (
            f"{self.assignment.employee.full_name} - "
            f"{self.progress_percentage}%"
        )

# Create your models here.
