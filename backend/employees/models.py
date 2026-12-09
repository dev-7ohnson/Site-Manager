from django.db import models

from django.db import models
from django.core.exceptions import ValidationError
from companies.models import Company, CompanyMember
from projects.models import ConstructionSite


class JobCategory(models.Model):

    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name='job_categories'
    )

    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']
        constraints = [
            models.UniqueConstraint(
                fields=['company', 'name'],
                name='unique_job_category_per_company'
            )
        ]

    def __str__(self):
        return f"{self.name} - {self.company.name}"


class Employee(models.Model):

    EMPLOYMENT_STATUS = [
        ('ACTIVE', 'Active'),
        ('INACTIVE', 'Inactive'),
        ('SUSPENDED', 'Suspended'),
        ('TERMINATED', 'Terminated'),
    ]

    GENDER_CHOICES = [
        ('MALE', 'Male'),
        ('FEMALE', 'Female'),
        ('OTHER', 'Other'),
        ('NOT_SPECIFIED', 'Prefer not to say'),
    ]

    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name='employees'
    )

    # Optional account membership.
    # This allows a company to register workers
    # who do not have system login accounts.
    membership = models.OneToOneField(
        CompanyMember,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='employee_profile'
    )

    employee_number = models.CharField(max_length=50)

    first_name = models.CharField(max_length=100)
    middle_name = models.CharField(max_length=100, blank=True)
    last_name = models.CharField(max_length=100)

    gender = models.CharField(
        max_length=20,
        choices=GENDER_CHOICES,
        default='NOT_SPECIFIED'
    )

    date_of_birth = models.DateField(null=True, blank=True)

    national_id = models.CharField(
        max_length=50,
        blank=True
    )

    phone = models.CharField(max_length=20)
    email = models.EmailField(blank=True)

    address = models.TextField(blank=True)

    emergency_contact_name = models.CharField(max_length=150)
    emergency_contact_phone = models.CharField(max_length=20)

    job_category = models.ForeignKey(
        JobCategory,
        on_delete=models.PROTECT,
        related_name='employees'
    )

    date_joined = models.DateField()

    employment_status = models.CharField(
        max_length=20,
        choices=EMPLOYMENT_STATUS,
        default='ACTIVE'
    )

    profile_photo = models.ImageField(
        upload_to='employees/',
        null=True,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['first_name', 'last_name']
        constraints = [
            models.UniqueConstraint(
                fields=['company', 'employee_number'],
                name='unique_employee_number_per_company'
            )
        ]

    def clean(self):
        super().clean()

        if self.membership_id and self.company_id:
            if self.membership.company_id != self.company_id:
                raise ValidationError({
                    'membership': 'The membership must belong to this company.'
                })

        if self.job_category_id and self.company_id:
            if self.job_category.company_id != self.company_id:
                raise ValidationError({
                    'job_category': 'The job category must belong to this company.'
                })

    @property
    def full_name(self):
        return f"{self.first_name} {self.middle_name} {self.last_name}".replace('  ', ' ').strip()

    def __str__(self):
        return f"{self.employee_number} - {self.full_name}"


class EmployeeSiteAssignment(models.Model):

    employee = models.ForeignKey(
        Employee,
        on_delete=models.CASCADE,
        related_name='site_assignments'
    )

    site = models.ForeignKey(
        ConstructionSite,
        on_delete=models.CASCADE,
        related_name='employee_assignments'
    )

    assigned_from = models.DateField()
    assigned_until = models.DateField(null=True, blank=True)

    is_active = models.BooleanField(default=True)

    assigned_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-assigned_at']

    def clean(self):
        super().clean()

        if self.employee_id and self.site_id:
            if self.employee.company_id != self.site.project.company_id:
                raise ValidationError(
                    'The employee and construction site must belong to the same company.'
                )

        if self.assigned_until and self.assigned_from:
            if self.assigned_until < self.assigned_from:
                raise ValidationError({
                    'assigned_until': 'The end date cannot be before the start date.'
                })

    def __str__(self):
        return f"{self.employee.full_name} - {self.site.name}"

# Create your models here.
