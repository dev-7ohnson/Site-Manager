
from django.db import models
from django.core.exceptions import ValidationError
from django.db.models import Q

from companies.models import CompanyMember
from employees.models import Employee, JobCategory


class PayRate(models.Model):
    """
    Stores either an individual employee pay rate or a shared
    job-category pay rate. Previous rates are retained for history.
    """

    RATE_TYPES = [
        ('HOURLY', 'Hourly'),
        ('DAILY', 'Daily'),
        ('WEEKLY', 'Weekly'),
        ('MONTHLY', 'Monthly'),
        ('TASK', 'Per Task'),
    ]

    # Set employee for an individual rate.
    # Leave employee empty for a category rate.
    employee = models.ForeignKey(
        Employee,
        on_delete=models.PROTECT,
        related_name='pay_rates',
        null=True,
        blank=True
    )

    # Set job_category for a shared category rate.
    # Leave job_category empty for an individual rate.
    job_category = models.ForeignKey(
        JobCategory,
        on_delete=models.PROTECT,
        related_name='pay_rates',
        null=True,
        blank=True
    )

    rate_type = models.CharField(
        max_length=20,
        choices=RATE_TYPES
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    currency = models.CharField(
        max_length=3,
        default='KES'
    )

    overtime_multiplier = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=1.5
    )

    effective_from = models.DateField()
    effective_until = models.DateField(
        null=True,
        blank=True
    )

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-effective_from']
        constraints = [
            models.CheckConstraint(
                condition=(
                    Q(employee__isnull=False, job_category__isnull=True)
                    | Q(employee__isnull=True, job_category__isnull=False)
                ),
                name='payrate_employee_or_category_required'
            )
        ]

    def clean(self):
        super().clean()

        if bool(self.employee_id) == bool(self.job_category_id):
            raise ValidationError(
                'A pay rate must be assigned to either one employee '
                'or one job category, not both.'
            )

        if self.amount is not None and self.amount <= 0:
            raise ValidationError({
                'amount': 'The pay rate must be greater than zero.'
            })

        if (
            self.overtime_multiplier is not None
            and self.overtime_multiplier < 1
        ):
            raise ValidationError({
                'overtime_multiplier':
                    'Overtime multiplier must be at least 1.'
            })

        if self.effective_until and self.effective_from:
            if self.effective_until < self.effective_from:
                raise ValidationError({
                    'effective_until':
                        'The end date cannot be before the start date.'
                })

        if self.employee_id and self.employee.company_id is None:
            raise ValidationError({
                'employee': 'The employee must belong to a company.'
            })

        if self.job_category_id:
            if not self.job_category.company_id:
                raise ValidationError({
                    'job_category':
                        'The job category must belong to a company.'
                })

    def __str__(self):
        if self.employee_id:
            assigned_to = self.employee.full_name
        elif self.job_category_id:
            assigned_to = f'{self.job_category.name} (Category)'
        else:
            assigned_to = 'Unassigned'

        return (
            f'{assigned_to} - {self.amount} {self.currency} '
            f'({self.rate_type})'
        )


class PayrollPeriod(models.Model):
    """Defines a payroll cycle for a company."""

    STATUS_CHOICES = [
        ('OPEN', 'Open'),
        ('PROCESSING', 'Processing'),
        ('APPROVED', 'Approved'),
        ('CLOSED', 'Closed'),
    ]

    company = models.ForeignKey(
        'companies.Company',
        on_delete=models.PROTECT,
        related_name='payroll_periods'
    )

    name = models.CharField(max_length=150)

    start_date = models.DateField()
    end_date = models.DateField()

    payment_date = models.DateField(null=True, blank=True)

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='OPEN'
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-start_date']
        constraints = [
            models.UniqueConstraint(
                fields=['company', 'start_date', 'end_date'],
                name='unique_payroll_period_per_company'
            )
        ]

    def clean(self):
        super().clean()

        if self.end_date and self.start_date:
            if self.end_date < self.start_date:
                raise ValidationError({
                    'end_date':
                        'The payroll period cannot end before it starts.'
                })

    def __str__(self):
        return f'{self.company.name} - {self.name}'


class PayrollRecord(models.Model):
    """
    Stores an employee's payroll calculation for a given period.
    Rate values are copied into snapshots so later rate changes
    do not alter an already-created payroll record.
    """

    STATUS_CHOICES = [
        ('DRAFT', 'Draft'),
        ('CALCULATED', 'Calculated'),
        ('APPROVED', 'Approved'),
        ('PARTIALLY_PAID', 'Partially Paid'),
        ('PAID', 'Paid'),
        ('CANCELLED', 'Cancelled'),
    ]

    period = models.ForeignKey(
        PayrollPeriod,
        on_delete=models.PROTECT,
        related_name='payroll_records'
    )

    employee = models.ForeignKey(
        Employee,
        on_delete=models.PROTECT,
        related_name='payroll_records'
    )

    pay_rate = models.ForeignKey(
        PayRate,
        on_delete=models.PROTECT,
        related_name='payroll_records'
    )

    # Historical pay-rate snapshots
    rate_type_snapshot = models.CharField(max_length=20)

    rate_amount_snapshot = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    overtime_multiplier_snapshot = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=1.5
    )

    currency = models.CharField(max_length=3, default='KES')

    regular_hours = models.DecimalField(
        max_digits=9,
        decimal_places=2,
        default=0
    )

    overtime_hours = models.DecimalField(
        max_digits=9,
        decimal_places=2,
        default=0
    )

    days_worked = models.DecimalField(
        max_digits=7,
        decimal_places=2,
        default=0
    )

    tasks_completed = models.PositiveIntegerField(default=0)

    basic_pay = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0
    )

    overtime_pay = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0
    )

    allowances_total = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0
    )

    bonuses_total = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0
    )

    gross_pay = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0
    )

    deductions_total = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0
    )

    net_pay = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='DRAFT'
    )

    calculated_at = models.DateTimeField(null=True, blank=True)

    approved_by = models.ForeignKey(
        CompanyMember,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name='approved_payroll_records'
    )

    approved_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['period', 'employee'],
                name='unique_employee_payroll_per_period'
            )
        ]

    def clean(self):
        super().clean()

        if self.period_id and self.employee_id:
            if self.period.company_id != self.employee.company_id:
                raise ValidationError(
                    'The employee and payroll period must belong '
                    'to the same company.'
                )

        if self.pay_rate_id and self.employee_id:
            rate = self.pay_rate

            # Individual rate must belong to this employee.
            individual_match = (
                rate.employee_id == self.employee_id
                and rate.job_category_id is None
            )

            # Category rate must match this employee's category.
            category_match = (
                rate.employee_id is None
                and rate.job_category_id == self.employee.job_category_id
            )

            if not (individual_match or category_match):
                raise ValidationError({
                    'pay_rate':
                        'The selected pay rate must belong to this employee '
                        'or their job category.'
                })

            # Ensure the pay rate belongs to the same company.
            rate_company_id = (
                rate.employee.company_id
                if rate.employee_id
                else rate.job_category.company_id
            )

            if rate_company_id != self.period.company_id:
                raise ValidationError({
                    'pay_rate':
                        'The pay rate must belong to the payroll company.'
                })

            # Ensure the rate covers the payroll period.
            if self.period_id:
                if rate.effective_from > self.period.start_date:
                    raise ValidationError({
                        'pay_rate':
                            'The pay rate does not cover the start '
                            'of this payroll period.'
                    })

                if (
                    rate.effective_until
                    and rate.effective_until < self.period.end_date
                ):
                    raise ValidationError({
                        'pay_rate':
                            'The pay rate expires before the end '
                            'of this payroll period.'
                    })

        if self.approved_by_id and self.period_id:
            if self.approved_by.company_id != self.period.company_id:
                raise ValidationError({
                    'approved_by':
                        'The approver must belong to the payroll company.'
                })

        numeric_fields = [
            'regular_hours',
            'overtime_hours',
            'days_worked',
            'basic_pay',
            'overtime_pay',
            'allowances_total',
            'bonuses_total',
            'gross_pay',
            'deductions_total',
            'net_pay',
        ]

        for field in numeric_fields:
            if getattr(self, field) < 0:
                raise ValidationError({
                    field: 'This value cannot be negative.'
                })

    def __str__(self):
        return f'{self.employee.full_name} - {self.period.name}'


class PayrollComponent(models.Model):
    """
    Stores individual allowances, bonuses and deductions
    attached to a payroll record.
    """

    COMPONENT_TYPES = [
        ('ALLOWANCE', 'Allowance'),
        ('BONUS', 'Bonus'),
        ('DEDUCTION', 'Deduction'),
    ]

    payroll_record = models.ForeignKey(
        PayrollRecord,
        on_delete=models.CASCADE,
        related_name='components'
    )

    component_type = models.CharField(
        max_length=20,
        choices=COMPONENT_TYPES
    )

    name = models.CharField(max_length=150)

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    description = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['component_type', 'name']

    def clean(self):
        super().clean()

        if self.amount <= 0:
            raise ValidationError({
                'amount':
                    'The component amount must be greater than zero.'
            })

    def __str__(self):
        return f'{self.name} - {self.amount}'
