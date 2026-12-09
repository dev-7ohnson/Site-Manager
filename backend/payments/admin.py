from django.contrib import admin

from django.contrib import admin

from .models import (
    EmployeePayment,
    PaymentTransactionEvent,
)


class PaymentTransactionEventInline(admin.TabularInline):
    model = PaymentTransactionEvent
    extra = 0
    readonly_fields = (
        'event_type',
        'provider_event_id',
        'result_code',
        'result_description',
        'received_at',
        'processed_at',
    )


@admin.register(EmployeePayment)
class EmployeePaymentAdmin(admin.ModelAdmin):
    list_display = (
        'internal_reference',
        'payroll_record',
        'payment_method',
        'amount',
        'currency',
        'status',
        'initiated_at',
        'completed_at',
    )

    list_filter = (
        'payment_method',
        'status',
        'currency',
    )

    search_fields = (
        'internal_reference',
        'provider_reference',
        'payroll_record__employee__first_name',
        'payroll_record__employee__last_name',
    )

    readonly_fields = (
        'internal_reference',
        'idempotency_key',
        'initiated_at',
    )

    inlines = [PaymentTransactionEventInline]


@admin.register(PaymentTransactionEvent)
class PaymentTransactionEventAdmin(admin.ModelAdmin):
    list_display = (
        'payment',
        'event_type',
        'result_code',
        'is_processed',
        'received_at',
    )

    list_filter = ('event_type', 'is_processed')
    search_fields = (
        'payment__internal_reference',
        'provider_event_id',
    )

    readonly_fields = (
        'payment',
        'event_type',
        'provider_event_id',
        'result_code',
        'result_description',
        'payload',
        'received_at',
    )

# Register your models here.
