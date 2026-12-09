from django.db import models
from django.db import models
from django.core.exceptions import ValidationError

from companies.models import Company, CompanyMember


class ReportDefinition(models.Model):
    """
    Stores available report configurations for each company.
    """

    REPORT_TYPES = [
        ('ATTENDANCE', 'Attendance Report'),
        ('PERFORMANCE', 'Performance Report'),
        ('PROJECT', 'Project Progress Report'),
        ('SITE', 'Construction Site Report'),
        ('PAYROLL', 'Payroll Report'),
        ('PAYMENT', 'Employee Payment Report'),
        ('TASK', 'Task Completion Report'),
        ('EXPENDITURE', 'Company Expenditure Report'),
    ]

    OUTPUT_FORMATS = [
        ('PDF', 'PDF'),
        ('EXCEL', 'Excel'),
        ('CSV', 'CSV'),
    ]

    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name='report_definitions'
    )

    name = models.CharField(max_length=200)

    report_type = models.CharField(
        max_length=30,
        choices=REPORT_TYPES
    )

    description = models.TextField(blank=True)

    output_format = models.CharField(
        max_length=10,
        choices=OUTPUT_FORMATS,
        default='PDF'
    )

    is_active = models.BooleanField(default=True)

    created_by = models.ForeignKey(
        CompanyMember,
        on_delete=models.PROTECT,
        related_name='created_report_definitions'
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']
        constraints = [
            models.UniqueConstraint(
                fields=['company', 'name'],
                name='unique_report_name_per_company'
            )
        ]

    def clean(self):
        super().clean()

        if self.company_id and self.created_by_id:
            if self.company_id != self.created_by.company_id:
                raise ValidationError({
                    'created_by': 'The report creator must belong to this company.'
                })

    def __str__(self):
        return f"{self.name} - {self.company.name}"


class ReportGeneration(models.Model):
    """
    Records each report generation request and its result.
    """

    GENERATION_STATUS = [
        ('PENDING', 'Pending'),
        ('PROCESSING', 'Processing'),
        ('COMPLETED', 'Completed'),
        ('FAILED', 'Failed'),
    ]

    definition = models.ForeignKey(
        ReportDefinition,
        on_delete=models.PROTECT,
        related_name='generations'
    )

    generated_by = models.ForeignKey(
        CompanyMember,
        on_delete=models.PROTECT,
        related_name='generated_reports'
    )

    date_from = models.DateField(null=True, blank=True)

    date_to = models.DateField(null=True, blank=True)

    # Stores additional filters such as project, site or employee IDs.
    filters = models.JSONField(default=dict, blank=True)

    status = models.CharField(
        max_length=20,
        choices=GENERATION_STATUS,
        default='PENDING'
    )

    output_file = models.FileField(
        upload_to='reports/%Y/%m/',
        null=True,
        blank=True
    )

    error_message = models.TextField(blank=True)

    generated_at = models.DateTimeField(
        auto_now_add=True
    )

    completed_at = models.DateTimeField(
        null=True,
        blank=True
    )

    class Meta:
        ordering = ['-generated_at']

    def clean(self):
        super().clean()

        if self.date_from and self.date_to:
            if self.date_to < self.date_from:
                raise ValidationError({
                    'date_to': 'The report end date cannot be before the start date.'
                })

        if self.definition_id and self.generated_by_id:
            if self.definition.company_id != self.generated_by.company_id:
                raise ValidationError({
                    'generated_by': 'The report generator must belong to the report company.'
                })

    def __str__(self):
        return (
            f"{self.definition.name} - "
            f"{self.generated_at.strftime('%Y-%m-%d %H:%M')}"
        )

# Create your models here.
