
from rest_framework import serializers

from .models import (
    PayRate,
    PayrollPeriod,
    PayrollRecord,
    PayrollComponent,
)


class PayRateSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(
        source='employee.full_name',
        read_only=True
    )

    category_name = serializers.CharField(
        source='job_category.name',
        read_only=True
    )

    class Meta:
        model = PayRate
        fields = '__all__'
        read_only_fields = ['created_at']

    def validate(self, attrs):
        employee = attrs.get(
            'employee',
            self.instance.employee if self.instance else None
        )

        category = attrs.get(
            'job_category',
            self.instance.job_category if self.instance else None
        )

        amount = attrs.get(
            'amount',
            self.instance.amount if self.instance else None
        )

        multiplier = attrs.get(
            'overtime_multiplier',
            self.instance.overtime_multiplier if self.instance else 1.5
        )

        start = attrs.get(
            'effective_from',
            self.instance.effective_from if self.instance else None
        )

        end = attrs.get(
            'effective_until',
            self.instance.effective_until if self.instance else None
        )

        # Exactly one assignment is required.
        if bool(employee) == bool(category):
            raise serializers.ValidationError({
                'assignment': (
                    'Select either an employee or a job category, '
                    'not both.'
                )
            })

        if amount is not None and amount <= 0:
            raise serializers.ValidationError({
                'amount': 'Pay rate must be greater than zero.'
            })

        if multiplier < 1:
            raise serializers.ValidationError({
                'overtime_multiplier': 'Multiplier must be at least 1.'
            })

        if start and end and end < start:
            raise serializers.ValidationError({
                'effective_until': 'End date cannot be before start date.'
            })

        if employee and category is None:
            if not employee.company_id:
                raise serializers.ValidationError({
                    'employee': 'Employee must belong to a company.'
                })

        if category:
            if not category.company_id:
                raise serializers.ValidationError({
                    'job_category': 'Job category must belong to a company.'
                })

        return attrs


class PayrollPeriodSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(
        source='company.name',
        read_only=True
    )

    class Meta:
        model = PayrollPeriod
        fields = '__all__'
        read_only_fields = ['created_at', 'status']

    def validate(self, attrs):
        start = attrs.get(
            'start_date',
            self.instance.start_date if self.instance else None
        )

        end = attrs.get(
            'end_date',
            self.instance.end_date if self.instance else None
        )

        if start and end and end < start:
            raise serializers.ValidationError({
                'end_date': 'End date cannot be before start date.'
            })

        return attrs


class PayrollRecordSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(
        source='employee.full_name',
        read_only=True
    )

    period_name = serializers.CharField(
        source='period.name',
        read_only=True
    )

    pay_rate_description = serializers.SerializerMethodField()

    class Meta:
        model = PayrollRecord
        fields = '__all__'

        read_only_fields = [
            'rate_type_snapshot',
            'rate_amount_snapshot',
            'currency',
            'basic_pay',
            'overtime_pay',
            'allowances_total',
            'bonuses_total',
            'gross_pay',
            'deductions_total',
            'net_pay',
            'status',
            'calculated_at',
            'approved_by',
            'approved_at',
            'created_at',
            'updated_at',
            'overtime_multiplier_snapshot',
        ]
        extra_kwargs = {
            'pay_rate': {'required': False}
        }

    def get_pay_rate_description(self, obj):
        rate = obj.pay_rate

        if rate.employee_id:
            return f'Individual rate: {rate.employee.full_name}'

        if rate.job_category_id:
            return f'Category rate: {rate.job_category.name}'

        return 'Unknown rate'

    def validate(self, attrs):
        period = attrs.get(
            'period',
            self.instance.period if self.instance else None
        )

        employee = attrs.get(
            'employee',
            self.instance.employee if self.instance else None
        )

        pay_rate = attrs.get(
            'pay_rate',
            self.instance.pay_rate if self.instance else None
        )

        if period and employee:
            if period.company_id != employee.company_id:
                raise serializers.ValidationError({
                    'employee': (
                        'Employee and payroll period must belong '
                        'to the same company.'
                    )
                })

        if pay_rate and employee:
            individual_match = (
                pay_rate.employee_id == employee.id
                and pay_rate.job_category_id is None
            )

            category_match = (
                pay_rate.employee_id is None
                and pay_rate.job_category_id == employee.job_category_id
            )

            if not (individual_match or category_match):
                raise serializers.ValidationError({
                    'pay_rate': (
                        'Select a pay rate assigned to this employee '
                        'or their job category.'
                    )
                })

        if period and pay_rate:
            rate_company_id = (
                pay_rate.employee.company_id
                if pay_rate.employee_id
                else pay_rate.job_category.company_id
            )

            if rate_company_id != period.company_id:
                raise serializers.ValidationError({
                    'pay_rate': (
                        'The pay rate must belong to the payroll company.'
                    )
                })

            if not pay_rate.is_active:
                raise serializers.ValidationError({
                    'pay_rate': 'The selected pay rate is inactive.'
                })

            if pay_rate.effective_from > period.start_date:
                raise serializers.ValidationError({
                    'pay_rate': (
                        'The pay rate does not cover the start '
                        'of this payroll period.'
                    )
                })

            if (
                pay_rate.effective_until
                and pay_rate.effective_until < period.end_date
            ):
                raise serializers.ValidationError({
                    'pay_rate': (
                        'The pay rate does not cover the end '
                        'of this payroll period.'
                    )
                })

        for field in [
            'regular_hours',
            'overtime_hours',
            'days_worked',
        ]:
            value = attrs.get(
                field,
                getattr(self.instance, field, 0)
                if self.instance else 0
            )

            if value < 0:
                raise serializers.ValidationError({
                    field: 'Value cannot be negative.'
                })

        return attrs


class PayrollComponentSerializer(serializers.ModelSerializer):
    class Meta:
        model = PayrollComponent
        fields = '__all__'
        read_only_fields = ['created_at']

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                'Component amount must be greater than zero.'
            )

        return value

    def validate_payroll_record(self, value):
        if (
            self.instance
            and value.id != self.instance.payroll_record_id
        ):
            raise serializers.ValidationError(
                'A component cannot be moved to another payroll record.'
            )

        return value
