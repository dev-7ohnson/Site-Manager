from django.contrib import admin

from django.contrib import admin
from .models import (
    PayRate,
    PayrollPeriod,
    PayrollRecord,
    PayrollComponent,
)


@admin.register(PayRate)
class PayRateAdmin(admin.ModelAdmin):
    list_display = (
        'employee',
        'rate_type',
        'amount',
        'currency',
        'effective_from',
        'effective_until',
        'is_active',
    )

    list_filter = ('rate_type', 'is_active', 'currency')
    search_fields = (
        'employee__first_name',
        'employee__last_name',
        'employee__employee_number',
    )


@admin.register(PayrollPeriod)
class PayrollPeriodAdmin(admin.ModelAdmin):
    list_display = (
        'name',
        'company',
        'start_date',
        'end_date',
        'payment_date',
        'status',
    )

    list_filter = ('status', 'company')
    search_fields = ('name',)


class PayrollComponentInline(admin.TabularInline):
    model = PayrollComponent
    extra = 1


@admin.register(PayrollRecord)
class PayrollRecordAdmin(admin.ModelAdmin):
    list_display = (
        'employee',
        'period',
        'basic_pay',
        'gross_pay',
        'deductions_total',
        'net_pay',
        'status',
    )

    list_filter = ('status', 'period')
    search_fields = (
        'employee__first_name',
        'employee__last_name',
        'employee__employee_number',
    )

    inlines = [PayrollComponentInline]


@admin.register(PayrollComponent)
class PayrollComponentAdmin(admin.ModelAdmin):
    list_display = (
        'payroll_record',
        'component_type',
        'name',
        'amount',
    )

    list_filter = ('component_type',)
    search_fields = ('name',)

# Register your models here.
