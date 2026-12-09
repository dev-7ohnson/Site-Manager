from django.db import models

from django.db import models
from django.core.exceptions import ValidationError

from companies.models import Company, CompanyMember
from employees.models import Employee
from projects.models import Project, ConstructionSite


class PerformanceCriterion(models.Model):
    """
    Defines the areas used to evaluate employees.
    Each company can maintain its own evaluation criteria.
    """

    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name='performance_criteria'
    )

    name = models.CharField(max_length=150)

    description = models.TextField(blank=True)

    weight = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=1
    )

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']
        constraints = [
            models.UniqueConstraint(
                fields=['company', 'name'],
                name='unique_performance_criterion_per_company'
            )
        ]

    def clean(self):
        super().clean()

        if self.weight <= 0:
            raise ValidationError({
                'weight': 'The criterion weight must be greater than zero.'
            })

    def __str__(self):
        return f"{self.name} - {self.company.name}"


class PerformanceReview(models.Model):
    """
    Stores an employee's performance review for a specific period.
    """

    REVIEW_STATUS = [
        ('DRAFT', 'Draft'),
        ('SUBMITTED', 'Submitted'),
        ('APPROVED', 'Approved'),
        ('REJECTED', 'Rejected'),
    ]

    employee = models.ForeignKey(
        Employee,
        on_delete=models.CASCADE,
        related_name='performance_reviews'
    )

    reviewer = models.ForeignKey(
        CompanyMember,
        on_delete=models.PROTECT,
        related_name='performance_reviews_given'
    )

    project = models.ForeignKey(
        Project,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='performance_reviews'
    )

    site = models.ForeignKey(
        ConstructionSite,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='performance_reviews'
    )

    review_period_start = models.DateField()
    review_period_end = models.DateField()

    overall_score = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=0
    )

    strengths = models.TextField(blank=True)

    areas_for_improvement = models.TextField(blank=True)

    recommendations = models.TextField(blank=True)

    employee_comments = models.TextField(blank=True)

    status = models.CharField(
        max_length=20,
        choices=REVIEW_STATUS,
        default='DRAFT'
    )

    reviewed_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-review_period_end']

    def clean(self):
        super().clean()

        if self.review_period_end and self.review_period_start:
            if self.review_period_end < self.review_period_start:
                raise ValidationError({
                    'review_period_end': 'The review end date cannot be before the start date.'
                })

        if self.overall_score < 0 or self.overall_score > 100:
            raise ValidationError({
                'overall_score': 'The score must be between 0 and 100.'
            })

        if self.employee_id and self.reviewer_id:
            if self.employee.company_id != self.reviewer.company_id:
                raise ValidationError({
                    'reviewer': 'The reviewer must belong to the employee company.'
                })

        if self.project_id and self.employee_id:
            if self.project.company_id != self.employee.company_id:
                raise ValidationError({
                    'project': 'The project must belong to the employee company.'
                })

        if self.site_id and self.project_id:
            if self.site.project_id != self.project_id:
                raise ValidationError({
                    'site': 'The site must belong to the selected project.'
                })

    def __str__(self):
        return f"{self.employee.full_name} - {self.review_period_end}"


class PerformanceScore(models.Model):
    """
    Stores an employee's score for an individual evaluation criterion.
    """

    review = models.ForeignKey(
        PerformanceReview,
        on_delete=models.CASCADE,
        related_name='scores'
    )

    criterion = models.ForeignKey(
        PerformanceCriterion,
        on_delete=models.PROTECT,
        related_name='scores'
    )

    score = models.DecimalField(
        max_digits=5,
        decimal_places=2
    )

    comments = models.TextField(blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['review', 'criterion'],
                name='unique_criterion_per_performance_review'
            )
        ]

    def clean(self):
        super().clean()

        if self.score < 0 or self.score > 100:
            raise ValidationError({
                'score': 'The criterion score must be between 0 and 100.'
            })

        if self.review_id and self.criterion_id:
            if self.review.employee.company_id != self.criterion.company_id:
                raise ValidationError(
                    'The evaluation criterion must belong to the employee company.'
                )

    def __str__(self):
        return f"{self.criterion.name}: {self.score}%"

# Create your models here.
