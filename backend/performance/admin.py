
from django.contrib import admin
from .models import (
    PerformanceCriterion,
    PerformanceReview,
    PerformanceScore
)


@admin.register(PerformanceCriterion)
class PerformanceCriterionAdmin(admin.ModelAdmin):
    list_display = (
        'name',
        'company',
        'weight',
        'is_active',
    )

    list_filter = ('company', 'is_active')
    search_fields = ('name',)


class PerformanceScoreInline(admin.TabularInline):
    model = PerformanceScore
    extra = 1


@admin.register(PerformanceReview)
class PerformanceReviewAdmin(admin.ModelAdmin):
    list_display = (
        'employee',
        'reviewer',
        'review_period_start',
        'review_period_end',
        'overall_score',
        'status',
    )

    list_filter = ('status', 'review_period_end')
    search_fields = (
        'employee__first_name',
        'employee__last_name',
    )

    inlines = [PerformanceScoreInline]


@admin.register(PerformanceScore)
class PerformanceScoreAdmin(admin.ModelAdmin):
    list_display = (
        'review',
        'criterion',
        'score',
    )

    list_filter = ('criterion',)

# Register your models here.
