from django.contrib import admin

from django.contrib import admin
from .models import ReportDefinition, ReportGeneration


@admin.register(ReportDefinition)
class ReportDefinitionAdmin(admin.ModelAdmin):
    list_display = (
        'name',
        'company',
        'report_type',
        'output_format',
        'is_active',
        'created_at',
    )

    list_filter = (
        'report_type',
        'output_format',
        'is_active',
        'company',
    )

    search_fields = ('name', 'description')


@admin.register(ReportGeneration)
class ReportGenerationAdmin(admin.ModelAdmin):
    list_display = (
        'definition',
        'generated_by',
        'status',
        'generated_at',
        'completed_at',
    )

    list_filter = ('status', 'generated_at')
    search_fields = (
        'definition__name',
        'generated_by__user__username',
    )

    readonly_fields = ('generated_at',)

# Register your models here.
