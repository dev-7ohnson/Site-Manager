
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone

from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.views import APIView
from rest_framework.response import Response

from companies.models import CompanyMember
from employees.models import Employee

from .models import (
    PayRate,
    PayrollPeriod,
    PayrollRecord,
    PayrollComponent,
)
from .services import (
    calculate_payroll_record,
    refresh_calculated_totals,
)
from .serializers import (
    PayRateSerializer,
    PayrollPeriodSerializer,
    PayrollRecordSerializer,
    PayrollComponentSerializer,
)


MANAGEMENT_ROLES = ['OWNER', 'EMPLOYER', 'MANAGER']
APPROVAL_ROLES = ['OWNER', 'EMPLOYER']


def require_role(user, company, roles):
    if not CompanyMember.objects.filter(
        user=user,
        company=company,
        role__in=roles
    ).exists():
        raise PermissionDenied(
            'You do not have permission to perform this action.'
        )


def get_membership(user, company):
    return get_object_or_404(
        CompanyMember,
        user=user,
        company=company
    )


def get_pay_rate_company(rate):
    """Return the company associated with an individual or category rate."""
    if rate.employee_id:
        return rate.employee.company

    if rate.job_category_id:
        return rate.job_category.company

    return None


def applicable_pay_rate(employee, period):
    """
    Find the best active rate covering the complete payroll period.

    An individual rate takes priority over a category rate.
    Within either assignment type, the most recently effective rate wins.
    """

    eligible_rates = PayRate.objects.filter(
        is_active=True,
        effective_from__lte=period.start_date
    ).filter(
        Q(effective_until__isnull=True)
        | Q(effective_until__gte=period.end_date)
    )

    individual_rate = eligible_rates.filter(
        employee=employee,
        job_category__isnull=True
    ).order_by('-effective_from', '-created_at').first()

    if individual_rate:
        return individual_rate

    if not employee.job_category_id:
        return None

    category_rate = eligible_rates.filter(
        employee__isnull=True,
        job_category_id=employee.job_category_id,
        job_category__company_id=period.company_id
    ).order_by('-effective_from', '-created_at').first()

    return category_rate


class PayRateListCreateView(generics.ListCreateAPIView):
    serializer_class = PayRateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = PayRate.objects.filter(
            Q(employee__company__companymember__user=self.request.user)
            | Q(job_category__company__companymember__user=self.request.user)
        ).select_related(
            'employee',
            'job_category'
        ).distinct()

        employee = self.request.query_params.get('employee')
        category = self.request.query_params.get('job_category')

        if employee:
            qs = qs.filter(employee_id=employee)

        if category:
            qs = qs.filter(job_category_id=category)

        return qs

    def perform_create(self, serializer):
        employee = serializer.validated_data.get('employee')
        category = serializer.validated_data.get('job_category')

        company = (
            employee.company if employee
            else category.company
        )

        require_role(
            self.request.user,
            company,
            MANAGEMENT_ROLES
        )

        serializer.save()


class PayRateDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PayRateSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PayRate.objects.filter(
            Q(employee__company__companymember__user=self.request.user)
            | Q(job_category__company__companymember__user=self.request.user)
        ).select_related(
            'employee',
            'job_category'
        ).distinct()

    def perform_update(self, serializer):
        rate = serializer.instance
        company = get_pay_rate_company(rate)

        require_role(
            self.request.user,
            company,
            MANAGEMENT_ROLES
        )

        updated_employee = serializer.validated_data.get(
            'employee',
            rate.employee
        )
        updated_category = serializer.validated_data.get(
            'job_category',
            rate.job_category
        )

        new_company = (
            updated_employee.company if updated_employee
            else updated_category.company
        )

        require_role(
            self.request.user,
            new_company,
            MANAGEMENT_ROLES
        )

        serializer.save()

    def perform_destroy(self, instance):
        company = get_pay_rate_company(instance)

        require_role(
            self.request.user,
            company,
            APPROVAL_ROLES
        )

        if instance.payroll_records.exists():
            raise PermissionDenied(
                'This pay rate is already used in payroll records. '
                'Deactivate it instead of deleting it.'
            )

        instance.delete()


class PayrollPeriodListCreateView(generics.ListCreateAPIView):
    serializer_class = PayrollPeriodSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PayrollPeriod.objects.filter(
            company__companymember__user=self.request.user
        ).distinct()

    def perform_create(self, serializer):
        company = serializer.validated_data['company']

        require_role(
            self.request.user,
            company,
            MANAGEMENT_ROLES
        )

        serializer.save()


class PayrollPeriodDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PayrollPeriodSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PayrollPeriod.objects.filter(
            company__companymember__user=self.request.user
        ).distinct()

    def perform_update(self, serializer):
        period = serializer.instance

        require_role(
            self.request.user,
            period.company,
            MANAGEMENT_ROLES
        )

        if period.status in ['APPROVED', 'CLOSED']:
            raise PermissionDenied(
                'This payroll period can no longer be edited.'
            )

        serializer.save()

    def perform_destroy(self, instance):
        require_role(
            self.request.user,
            instance.company,
            APPROVAL_ROLES
        )

        if instance.payroll_records.exists():
            raise PermissionDenied(
                'Cannot delete a payroll period containing payroll records.'
            )

        instance.delete()


class PayrollRecordListCreateView(generics.ListCreateAPIView):
    serializer_class = PayrollRecordSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = PayrollRecord.objects.filter(
            period__company__companymember__user=self.request.user
        ).select_related(
            'employee',
            'period',
            'pay_rate',
            'pay_rate__job_category'
        ).distinct()

        period = self.request.query_params.get('period')
        employee = self.request.query_params.get('employee')
        record_status = self.request.query_params.get('status')

        if period:
            qs = qs.filter(period_id=period)

        if employee:
            qs = qs.filter(employee_id=employee)

        if record_status:
            qs = qs.filter(status=record_status)

        return qs

    def perform_create(self, serializer):
        period = serializer.validated_data['period']
        employee = serializer.validated_data['employee']

        require_role(
            self.request.user,
            period.company,
            MANAGEMENT_ROLES
        )

        if period.status != 'OPEN':
            raise PermissionDenied(
                'Payroll records can only be created in an open period.'
            )

        if employee.company_id != period.company_id:
            raise PermissionDenied(
                'Employee does not belong to this payroll company.'
            )

        rate = serializer.validated_data.get('pay_rate')

        # Automatically resolve the rate if one was not supplied.
        if rate is None:
            rate = applicable_pay_rate(employee, period)

        if rate is None:
            raise ValidationError({
                'pay_rate': (
                    f'No active pay rate covers this payroll period '
                    f'for {employee.full_name}.'
                )
            })

        serializer.save(
            pay_rate=rate,
            rate_type_snapshot=rate.rate_type,
            rate_amount_snapshot=rate.amount,
            overtime_multiplier_snapshot=rate.overtime_multiplier,
            currency=rate.currency,
        )


class BulkPayrollGenerationView(APIView):
    """
    Generate individual payroll records for selected employees,
    selected job categories, or every employee in a company.
    """

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        period_id = request.data.get('period')
        employee_ids = request.data.get('employee_ids', [])
        category_ids = request.data.get('job_category_ids', [])
        all_employees = request.data.get('all_employees', False)

        if not period_id:
            raise ValidationError({
                'period': 'A payroll period is required.'
            })

        if not isinstance(employee_ids, list):
            raise ValidationError({
                'employee_ids': 'Provide a list of employee IDs.'
            })

        if not isinstance(category_ids, list):
            raise ValidationError({
                'job_category_ids': 'Provide a list of category IDs.'
            })

        period = get_object_or_404(
            PayrollPeriod.objects.filter(
                company__companymember__user=request.user
            ).distinct(),
            pk=period_id
        )

        require_role(
            request.user,
            period.company,
            MANAGEMENT_ROLES
        )

        if period.status != 'OPEN':
            raise PermissionDenied(
                'Bulk payroll can only be generated in an open period.'
            )

        employees = Employee.objects.filter(
            company=period.company
        )

        if not all_employees:
            selected_query = Q(pk__in=employee_ids)

            if category_ids:
                selected_query |= Q(job_category_id__in=category_ids)

            if not employee_ids and not category_ids:
                raise ValidationError({
                    'selection': (
                        'Select employees, job categories, '
                        'or set all_employees to true.'
                    )
                })

            employees = employees.filter(selected_query)

        employees = employees.order_by('id').distinct()

        if not employees.exists():
            raise ValidationError({
                'selection': 'No matching employees were found.'
            })

        created_records = []
        skipped_records = []

        with transaction.atomic():
            for employee in employees:
                existing = PayrollRecord.objects.filter(
                    period=period,
                    employee=employee
                ).first()

                if existing:
                    skipped_records.append({
                        'employee_id': employee.id,
                        'employee_name': employee.full_name,
                        'reason': 'A payroll record already exists.'
                    })
                    continue

                rate = applicable_pay_rate(employee, period)

                if rate is None:
                    skipped_records.append({
                        'employee_id': employee.id,
                        'employee_name': employee.full_name,
                        'reason': 'No applicable active pay rate found.'
                    })
                    continue

                record = PayrollRecord.objects.create(
                    period=period,
                    employee=employee,
                    pay_rate=rate,
                    rate_type_snapshot=rate.rate_type,
                    rate_amount_snapshot=rate.amount,
                    overtime_multiplier_snapshot=rate.overtime_multiplier,
                    currency=rate.currency,
                )

                created_records.append(record)

        return Response({
            'message': 'Bulk payroll generation completed.',
            'created_count': len(created_records),
            'skipped_count': len(skipped_records),
            'created_records': PayrollRecordSerializer(
                created_records,
                many=True
            ).data,
            'skipped_records': skipped_records,
        }, status=status.HTTP_201_CREATED)


class PayrollRecordDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PayrollRecordSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PayrollRecord.objects.filter(
            period__company__companymember__user=self.request.user
        ).distinct()

    def perform_update(self, serializer):
        record = serializer.instance

        require_role(
            self.request.user,
            record.period.company,
            MANAGEMENT_ROLES
        )

        if record.status in [
            'APPROVED',
            'PARTIALLY_PAID',
            'PAID',
            'CANCELLED'
        ]:
            raise PermissionDenied(
                'This payroll record cannot be edited.'
            )

        serializer.save()

        if record.status == 'CALCULATED':
            refresh_calculated_totals(record.id)

    def perform_destroy(self, instance):
        require_role(
            self.request.user,
            instance.period.company,
            APPROVAL_ROLES
        )

        if instance.status in [
            'APPROVED',
            'PARTIALLY_PAID',
            'PAID',
            'CANCELLED'
        ]:
            raise PermissionDenied(
                'Finalized payroll records cannot be deleted.'
            )

        instance.delete()


class PayrollApprovalView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        record = get_object_or_404(
            PayrollRecord.objects.filter(
                period__company__companymember__user=request.user
            ),
            pk=pk
        )

        company = record.period.company

        require_role(
            request.user,
            company,
            APPROVAL_ROLES
        )

        if record.status != 'CALCULATED':
            raise PermissionDenied(
                'Only calculated payroll records can be approved.'
            )

        record.status = 'APPROVED'
        record.approved_by = get_membership(request.user, company)
        record.approved_at = timezone.now()
        record.save()

        return Response(PayrollRecordSerializer(record).data)


class PayrollCalculationView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        record = get_object_or_404(
            PayrollRecord.objects.filter(
                period__company__companymember__user=request.user
            ),
            pk=pk
        )

        require_role(
            request.user,
            record.period.company,
            MANAGEMENT_ROLES
        )

        calculated_record = calculate_payroll_record(record.id)

        return Response(
            PayrollRecordSerializer(calculated_record).data
        )


class PayrollComponentListCreateView(generics.ListCreateAPIView):
    serializer_class = PayrollComponentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = PayrollComponent.objects.filter(
            payroll_record__period__company__companymember__user=self.request.user
        ).distinct()

        record = self.request.query_params.get('payroll_record')

        if record:
            qs = qs.filter(payroll_record_id=record)

        return qs

    def perform_create(self, serializer):
        record = serializer.validated_data['payroll_record']

        require_role(
            self.request.user,
            record.period.company,
            MANAGEMENT_ROLES
        )

        if record.status in [
            'APPROVED',
            'PARTIALLY_PAID',
            'PAID',
            'CANCELLED'
        ]:
            raise PermissionDenied(
                'Components cannot be added to a finalized payroll record.'
            )

        serializer.save()

        if record.status == 'CALCULATED':
            refresh_calculated_totals(record.id)


class PayrollComponentDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = PayrollComponentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PayrollComponent.objects.filter(
            payroll_record__period__company__companymember__user=self.request.user
        ).distinct()

    def perform_update(self, serializer):
        record = serializer.instance.payroll_record

        require_role(
            self.request.user,
            record.period.company,
            MANAGEMENT_ROLES
        )

        if record.status in [
            'APPROVED',
            'PARTIALLY_PAID',
            'PAID',
            'CANCELLED'
        ]:
            raise PermissionDenied(
                'This payroll record is finalized.'
            )

        serializer.save()

        if record.status == 'CALCULATED':
            refresh_calculated_totals(record.id)

    def perform_destroy(self, instance):
        record = instance.payroll_record

        require_role(
            self.request.user,
            record.period.company,
            MANAGEMENT_ROLES
        )

        if record.status in [
            'APPROVED',
            'PARTIALLY_PAID',
            'PAID',
            'CANCELLED'
        ]:
            raise PermissionDenied(
                'This payroll record is finalized.'
            )

        instance.delete()

        if record.status == 'CALCULATED':
            refresh_calculated_totals(record.id)


class BulkPayrollComponentView(APIView):
    """
    Apply one shared allowance, bonus, or deduction
    to multiple payroll records.
    """

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        from django.db import transaction
        from rest_framework import status
        from rest_framework.exceptions import ValidationError
        from .services import refresh_calculated_totals

        payroll_record_ids = request.data.get('payroll_record_ids')
        component_type = request.data.get('component_type')
        name = request.data.get('name')
        amount = request.data.get('amount')
        description = request.data.get('description', '')

        if not isinstance(payroll_record_ids, list) or not payroll_record_ids:
            raise ValidationError({
                'payroll_record_ids': 'Provide a non-empty list of payroll record IDs.'
            })

        if len(payroll_record_ids) != len(set(payroll_record_ids)):
            raise ValidationError({
                'payroll_record_ids': 'Duplicate payroll record IDs are not allowed.'
            })

        if component_type not in ['ALLOWANCE', 'BONUS', 'DEDUCTION']:
            raise ValidationError({
                'component_type': 'Choose ALLOWANCE, BONUS, or DEDUCTION.'
            })

        if not name or amount is None:
            raise ValidationError({
                'detail': 'Component name and amount are required.'
            })

        try:
            amount = float(amount)
        except (TypeError, ValueError):
            raise ValidationError({'amount': 'Enter a valid amount.'})

        if amount <= 0:
            raise ValidationError({'amount': 'Amount must be greater than zero.'})

        records = list(
            PayrollRecord.objects.filter(
                id__in=payroll_record_ids
            ).select_related(
                'period',
                'employee',
                'period__company'
            )
        )

        if len(records) != len(payroll_record_ids):
            raise ValidationError({
                'payroll_record_ids': 'One or more payroll records do not exist.'
            })

        company_ids = {record.period.company_id for record in records}

        if len(company_ids) != 1:
            raise ValidationError({
                'payroll_record_ids': 'All selected payroll records must belong to the same company.'
            })

        company_id = next(iter(company_ids))

        membership = CompanyMember.objects.filter(
            user=request.user,
            company_id=company_id,
            role__in=['OWNER', 'EMPLOYER', 'MANAGER']
        ).exists()

        if not membership:
            raise PermissionDenied(
                'You do not have permission to manage payroll for this company.'
            )

        for record in records:
            if record.status not in ['DRAFT', 'CALCULATED']:
                raise ValidationError({
                    'detail': (
                        f'Payroll record {record.id} is {record.status}. '
                        'Only DRAFT or CALCULATED records can receive components.'
                    )
                })

        created_components = []

        with transaction.atomic():
            for record in records:
                component = PayrollComponent.objects.create(
                    payroll_record=record,
                    component_type=component_type,
                    name=name,
                    amount=amount,
                    description=description
                )

                created_components.append(component)

            for record in records:
                if record.status == 'CALCULATED':
                    refresh_calculated_totals(record.id)

        return Response(
            {
                'message': 'Payroll component applied successfully.',
                'component_type': component_type,
                'name': name,
                'amount_per_employee': str(amount),
                'employees_affected': len(created_components),
                'components': PayrollComponentSerializer(
                    created_components,
                    many=True
                ).data
            },
            status=status.HTTP_201_CREATED
        )
