
from rest_framework import serializers

from .models import EmployeePayment, PaymentTransactionEvent


class EmployeePaymentSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(
        source="payroll_record.employee.full_name",
        read_only=True
    )
    payroll_reference = serializers.CharField(
        source="payroll_record_id",
        read_only=True
    )
    initiated_by_name = serializers.CharField(
        source="initiated_by.user.username",
        read_only=True
    )

    class Meta:
        model = EmployeePayment
        fields = "__all__"
        read_only_fields = [
            "status",
            "idempotency_key",
            "provider_reference",
            "internal_reference",
            "initiated_by",
            "initiated_at",
            "completed_at",
            "failure_reason",
        ]

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                "Payment amount must be greater than zero."
            )
        return value

    def validate(self, attrs):
        payroll_record = attrs.get(
            "payroll_record",
            self.instance.payroll_record if self.instance else None
        )

        if payroll_record and payroll_record.status not in [
            "APPROVED",
            "PARTIALLY_PAID",
        ]:
            raise serializers.ValidationError({
                "payroll_record":
                    "Payments can only be created for approved payroll records."
            })

        if payroll_record:
            currency = attrs.get("currency", payroll_record.currency)
            if currency != payroll_record.currency:
                raise serializers.ValidationError({
                    "currency":
                        "Payment currency must match the payroll currency."
                })

        return attrs


class PaymentTransactionEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentTransactionEvent
        fields = "__all__"
        read_only_fields = fields
