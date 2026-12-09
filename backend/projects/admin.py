from django.contrib import admin

from django.contrib import admin
from .models import Project, ConstructionSite


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = (
        'name',
        'company',
        'project_code',
        'project_manager',
        'status',
        'start_date',
    )

    list_filter = ('status', 'company')
    search_fields = ('name', 'project_code', 'location')


@admin.register(ConstructionSite)
class ConstructionSiteAdmin(admin.ModelAdmin):
    list_display = (
        'name',
        'project',
        'site_code',
        'site_manager',
        'status',
    )

    list_filter = ('status',)
    search_fields = ('name', 'site_code', 'address')

# Register your models here.
