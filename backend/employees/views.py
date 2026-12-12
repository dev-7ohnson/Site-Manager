
from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied
from django.db import transaction
from rest_framework.exceptions import ValidationError

from .models import (
    JobCategory,
    Employee,
    EmployeeSiteAssignment
)

from .serializers import (
    JobCategorySerializer,
    EmployeeSerializer,
    EmployeeSiteAssignmentSerializer
)

from companies.models import CompanyMember



MANAGEMENT_ROLES = ['OWNER', 'EMPLOYER', 'MANAGER']
DELETE_ROLES = ['OWNER', 'EMPLOYER']


def user_has_company_role(user, company, roles):
    return CompanyMember.objects.filter(
        company=company,
        user=user,
        role__in=roles
    ).exists()


class CompanyAccessMixin:

    def check_company_permission(self, company, roles):
        if not user_has_company_role(
            self.request.user,
            company,
            roles
        ):
            raise PermissionDenied(
                'You are not authorized to perform this action.'
            )


# JOB CATEGORY VIEWS

class JobCategoryListCreateView(generics.ListCreateAPIView):

    serializer_class = JobCategorySerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return JobCategory.objects.filter(
            company__companymember__user=self.request.user
        ).distinct().select_related('company')

    def perform_create(self, serializer):
        company = serializer.validated_data['company']

        self.check_company_permission(company, MANAGEMENT_ROLES)

        serializer.save()

    def check_company_permission(self, company, roles):
        if not user_has_company_role(
            self.request.user, company, roles
        ):
            raise PermissionDenied(
                'You are not authorized to manage job categories.'
            )


class JobCategoryDetailView(
    CompanyAccessMixin,
    generics.RetrieveUpdateDestroyAPIView
):

    serializer_class = JobCategorySerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return JobCategory.objects.filter(
            company__companymember__user=self.request.user
        ).distinct().select_related('company')

    def update(self, request, *args, **kwargs):
        category = self.get_object()

        self.check_company_permission(
            category.company,
            MANAGEMENT_ROLES
        )

        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        category = self.get_object()

        self.check_company_permission(
            category.company,
            DELETE_ROLES
        )

        return super().destroy(request, *args, **kwargs)


# EMPLOYEE VIEWS

class EmployeeListCreateView(generics.ListCreateAPIView):

    serializer_class = EmployeeSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        queryset = Employee.objects.filter(
            company__companymember__user=self.request.user
        ).distinct().select_related(
            'company',
            'membership__user',
            'job_category'
        )

        company_id = self.request.query_params.get('company')
        status = self.request.query_params.get('status')
        category_id = self.request.query_params.get('job_category')

        if company_id:
            queryset = queryset.filter(company_id=company_id)

        if status:
            queryset = queryset.filter(employment_status=status.upper())

        if category_id:
            queryset = queryset.filter(job_category_id=category_id)

        return queryset

    def perform_create(self, serializer):
        company = serializer.validated_data['company']

        if not user_has_company_role(
            self.request.user, company, MANAGEMENT_ROLES
        ):
            raise PermissionDenied(
                'You are not authorized to register employees for this company.'
            )

        serializer.save()


class EmployeeDetailView(
    CompanyAccessMixin,
    generics.RetrieveUpdateDestroyAPIView
):

    serializer_class = EmployeeSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Employee.objects.filter(
            company__companymember__user=self.request.user
        ).distinct().select_related(
            'company',
            'membership__user',
            'job_category'
        )

    def update(self, request, *args, **kwargs):
        employee = self.get_object()

        self.check_company_permission(
            employee.company,
            MANAGEMENT_ROLES
        )

        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        employee = self.get_object()

        self.check_company_permission(
            employee.company,
            DELETE_ROLES
        )

        return super().destroy(request, *args, **kwargs)


# EMPLOYEE SITE ASSIGNMENT VIEWS

    # EMPLOYEE SITE ASSIGNMENT VIEWS

    MAX_ACTIVE_SITES_PER_EMPLOYEE = 3

class EmployeeSiteAssignmentListCreateView(
        generics.ListCreateAPIView
    ):
        serializer_class = EmployeeSiteAssignmentSerializer
        permission_classes = [permissions.IsAuthenticated]

        def get_queryset(self):
            queryset = EmployeeSiteAssignment.objects.filter(
                employee__company__companymember__user=self.request.user
            ).distinct().select_related(
                'employee',
                'site',
                'site__project'
            )

            employee_id = self.request.query_params.get('employee')
            site_id = self.request.query_params.get('site')
            active = self.request.query_params.get('active')

            if employee_id:
                queryset = queryset.filter(employee_id=employee_id)

            if site_id:
                queryset = queryset.filter(site_id=site_id)

            if active is not None:
                queryset = queryset.filter(
                    is_active=active.lower() == 'true'
                )

            return queryset

        def perform_create(self, serializer):
            employee = serializer.validated_data['employee']
            site = serializer.validated_data['site']

            with transaction.atomic():

                # Lock the employee record to prevent simultaneous
                # assignment requests from bypassing the limit.
                locked_employee = Employee.objects.select_for_update().get(
                    pk=employee.pk
                )

                if locked_employee.company_id != site.project.company_id:
                    raise ValidationError({
                        'site': (
                            'The employee and site must belong '
                            'to the same company.'
                        )
                    })

                self.check_company_permission(
                    locked_employee.company,
                    MANAGEMENT_ROLES
                )

                is_active = serializer.validated_data.get(
                    'is_active',
                    True
                )

                if is_active:
                    active_count = EmployeeSiteAssignment.objects.filter(
                        employee=locked_employee,
                        is_active=True
                    ).count()

                    if active_count >= MAX_ACTIVE_SITES_PER_EMPLOYEE:
                        raise ValidationError({
                            'employee': (
                                'This employee already has three active '
                                'site assignments. Deactivate an existing '
                                'assignment before assigning another site.'
                            )
                        })

                serializer.save()

        def check_company_permission(self, company, roles):
            if not user_has_company_role(
                    self.request.user,
                    company,
                    roles
            ):
                raise PermissionDenied(
                    'You are not authorized to manage site assignments.'
                )

class EmployeeSiteAssignmentDetailView(
        CompanyAccessMixin,
        generics.RetrieveUpdateDestroyAPIView
    ):
        serializer_class = EmployeeSiteAssignmentSerializer
        permission_classes = [permissions.IsAuthenticated]

        def get_queryset(self):
            return EmployeeSiteAssignment.objects.filter(
                employee__company__companymember__user=self.request.user
            ).distinct().select_related(
                'employee',
                'site',
                'site__project'
            )

        def update(self, request, *args, **kwargs):
            assignment = self.get_object()

            self.check_company_permission(
                assignment.employee.company,
                MANAGEMENT_ROLES
            )

            # An assignment belongs to one employee. Do not allow
            # changing its employee through an update request.
            requested_employee = request.data.get('employee')

            if (
                    requested_employee is not None
                    and str(requested_employee) != str(assignment.employee_id)
            ):
                raise ValidationError({
                    'employee': (
                        'You cannot change the employee on an existing '
                        'site assignment. Create a new assignment instead.'
                    )
                })

            with transaction.atomic():
                # Use the same employee lock as assignment creation.
                # This serializes activation and creation operations.
                Employee.objects.select_for_update().get(
                    pk=assignment.employee_id
                )

                return super().update(
                    request,
                    *args,
                    **kwargs
                )

        def perform_update(self, serializer):
            assignment = serializer.instance
            employee = assignment.employee

            is_active = serializer.validated_data.get(
                'is_active',
                assignment.is_active
            )

            if is_active:
                active_count = EmployeeSiteAssignment.objects.filter(
                    employee=employee,
                    is_active=True
                ).exclude(
                    pk=assignment.pk
                ).count()

                if active_count >= MAX_ACTIVE_SITES_PER_EMPLOYEE:
                    raise ValidationError({
                        'is_active': (
                            'This employee already has three active '
                            'site assignments. Deactivate another site '
                            'before activating this assignment.'
                        )
                    })

            serializer.save()

        def destroy(self, request, *args, **kwargs):
            assignment = self.get_object()

            self.check_company_permission(
                assignment.employee.company,
                DELETE_ROLES
            )

            return super().destroy(request, *args, **kwargs)

