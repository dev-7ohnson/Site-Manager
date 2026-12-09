from django.db import models

import uuid

from django.db import models
from django.core.exceptions import ValidationError

from companies.models import CompanyMember
from payroll.models import PayrollRecord


class EmployeePayment(models.Model):
    """
    Records an actual payment made against an employee's payroll.
    A payroll record can have multiple payments to support
    partial disbursements.
    """

    PAYMENT_METHODS = [
        ('MPESA', 'M-Pesa'),
        ('BANK', 'Bank Transfer'),
        ('CASH', 'Cash'),
    ]

    PAYMENT_STATUS = [
        ('PENDING', 'Pending'),
        ('PROCESSING', 'Processing'),
        ('SUCCESS', 'Successful'),
        ('FAILED', 'Failed'),
        ('REVERSED', 'Reversed'),
    ]

    payroll_record = models.ForeignKey(
        PayrollRecord,
        on_delete=models.PROTECT,
        related_name='payments'
    )

    payment_method = models.CharField(
        max_length=20,
        choices=PAYMENT_METHODS
    )

    amount = models.DecimalField(
        max_digits=14,
        decimal_places=2
    )

    currency = models.CharField(
        max_length=3,
        default='KES'
    )

    recipient_phone = models.CharField(
        max_length=20,
        blank=True
    )

    recipient_account = models.CharField(
        max_length=100,
        blank=True
    )

    status = models.CharField(
        max_length=20,
        choices=PAYMENT_STATUS,
        default='PENDING'
    )

    # Unique key to protect against duplicate payment requests.
    idempotency_key = models.UUIDField(
        default=uuid.uuid4,
        unique=True,
        editable=False
    )

    # Reference returned by M-Pesa, bank or another provider.
    provider_reference = models.CharField(
        max_length=100,
        null=True,
        blank=True,
        unique=True
    )
    originator_conversation_id = models.CharField(
    max_length=100,
    unique=True,
    null=True,
    blank=True,
)

    conversation_id = models.CharField(
    max_length=100,
    blank=True,
)
    internal_reference = models.CharField(
        max_length=100,
        unique=True,
        editable=False,
        blank=True
    )

    initiated_by = models.ForeignKey(
        CompanyMember,
        on_delete=models.PROTECT,
        related_name='employee_payments_initiated'
    )

    initiated_at = models.DateTimeField(auto_now_add=True)

    completed_at = models.DateTimeField(null=True, blank=True)

    failure_reason = models.TextField(blank=True)

    notes = models.TextField(blank=True)

    def save(self, *args, **kwargs):
        if not self.internal_reference:
            self.internal_reference = (
                f"SM-PAY-{uuid.uuid4().hex[:16].upper()}"
            )

        super().save(*args, **kwargs)

    def clean(self):
        super().clean()

        if self.amount <= 0:
            raise ValidationError({
                'amount': 'Payment amount must be greater than zero.'
            })

        if self.payroll_record_id and self.initiated_by_id:
            if (
                self.payroll_record.period.company_id
                != self.initiated_by.company_id
            ):
                raise ValidationError({
                    'initiated_by': 'The payment initiator must belong to the payroll company.'
                })

        if self.currency and self.payroll_record_id:
            if self.currency != self.payroll_record.currency:
                raise ValidationError({
                    'currency': 'Payment currency must match payroll currency.'
                })

    class Meta:
        ordering = ['-initiated_at']

    def __str__(self):
        return f"{self.internal_reference} - {self.amount} {self.currency}"


class PaymentTransactionEvent(models.Model):
    """
    Stores payment provider responses and callback events
    for auditing and transaction verification.
    """

    EVENT_TYPES = [
        ('REQUEST', 'Payment Request'),
        ('CALLBACK', 'Provider Callback'),
        ('QUERY', 'Transaction Query'),
        ('REVERSAL', 'Reversal Notification'),
    ]

    payment = models.ForeignKey(
        EmployeePayment,
        on_delete=models.PROTECT,
        related_name='transaction_events'
    )

    event_type = models.CharField(
        max_length=20,
        choices=EVENT_TYPES
    )

    provider_event_id = models.CharField(
        max_length=150,
        blank=True
    )

    result_code = models.CharField(
        max_length=50,
        blank=True
    )

    result_description = models.TextField(blank=True)

    # Store provider callback/response data for audit purposes.
    # Never put passwords, access tokens or security credentials here.
    payload = models.JSONField(default=dict, blank=True)

    is_processed = models.BooleanField(default=False)

    received_at = models.DateTimeField(auto_now_add=True)

    processed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-received_at']

    def __str__(self):
        return f"{self.payment.internal_reference} - {self.event_type}"

# Create your models here.
