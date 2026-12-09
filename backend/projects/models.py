from django.db import models

from django.db import models
from companies.models import Company, CompanyMember


class Project(models.Model):

    STATUS_CHOICES = [
        ('PLANNING', 'Planning'),
        ('ONGOING', 'Ongoing'),
        ('ON_HOLD', 'On Hold'),
        ('COMPLETED', 'Completed'),
        ('CANCELLED', 'Cancelled'),
    ]

    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name='projects'
    )

    name = models.CharField(max_length=255)

    project_code = models.CharField(max_length=50)

    description = models.TextField(blank=True)

    location = models.CharField(max_length=255)

    start_date = models.DateField()
    expected_completion_date = models.DateField()

    actual_completion_date = models.DateField(
        null=True,
        blank=True
    )

    budget = models.DecimalField(
        max_digits=15,
        decimal_places=2,
        default=0
    )

    project_manager = models.ForeignKey(
        CompanyMember,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='managed_projects'
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='PLANNING'
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['company', 'project_code'],
                name='unique_project_code_per_company'
            )
        ]

    def __str__(self):
        return f"{self.name} - {self.company.name}"


class ConstructionSite(models.Model):

    STATUS_CHOICES = [
        ('ACTIVE', 'Active'),
        ('INACTIVE', 'Inactive'),
        ('COMPLETED', 'Completed'),
    ]

    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name='sites'
    )

    name = models.CharField(max_length=255)

    site_code = models.CharField(max_length=50)

    address = models.TextField()

    site_manager = models.ForeignKey(
        CompanyMember,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='managed_sites'
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='ACTIVE'
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']
        constraints = [
            models.UniqueConstraint(
                fields=['project', 'site_code'],
                name='unique_site_code_per_project'
            )
        ]

    def __str__(self):
        return f"{self.name} - {self.project.name}"

# Create your models here.
