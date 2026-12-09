
from rest_framework import serializers

from .models import (
    JobCategory,
    Employee,
    EmployeeSiteAssignment
)


class JobCategorySerializer(serializers.ModelSerializer):

    company_name = serializers.CharField(
        source='company.name',
        read_only=True
    )

    class Meta:
        model = JobCategory
        fields = [
            'id',
            'company',
            'company_name',
            'name',
            'description',
            'created_at',
        ]

        read_only_fields = ['id', 'created_at']


class EmployeeSerializer(serializers.ModelSerializer):

    full_name = serializers.CharField(read_only=True)

    company_name = serializers.CharField(
        source='company.name',
        read_only=True
    )

    job_category_name = serializers.CharField(
        source='job_category.name',
        read_only=True
    )

    membership_username = serializers.SerializerMethodField()

    class Meta:
        model = Employee
        fields = [
            'id',
            'company',
            'company_name',
            'membership',
            'membership_username',
            'employee_number',
            'first_name',
            'middle_name',
            'last_name',
            'full_name',
            'gender',
            'date_of_birth',
            'national_id',
            'phone',
            'email',
            'address',
            'emergency_contact_name',
            'emergency_contact_phone',
            'job_category',
            'job_category_name',
            'date_joined',
            'employment_status',
            'profile_photo',
            'created_at',
            'updated_at',
        ]

        read_only_fields = [
            'id',
            'created_at',
            'updated_at',
        ]

    def get_membership_username(self, obj):
        if obj.membership:
            return obj.membership.user.username
        return None

    def validate(self, attrs):
        company = attrs.get(
            'company',
            getattr(self.instance, 'company', None)
        )

        membership = attrs.get(
            'membership',
            getattr(self.instance, 'membership', None)
        )

        job_category = attrs.get(
            'job_category',
            getattr(self.instance, 'job_category', None)
        )

        if membership and company:
            if membership.company_id != company.id:
                raise serializers.ValidationError({
                    'membership': 'The membership must belong to this company.'
                })

        if job_category and company:
            if job_category.company_id != company.id:
                raise serializers.ValidationError({
                    'job_category': 'The job category must belong to this company.'
                })

        return attrs


class EmployeeSiteAssignmentSerializer(serializers.ModelSerializer):

    employee_name = serializers.CharField(
        source='employee.full_name',
        read_only=True
    )

    site_name = serializers.CharField(
        source='site.name',
        read_only=True
    )

    project_name = serializers.CharField(
        source='site.project.name',
        read_only=True
    )

    class Meta:
        model = EmployeeSiteAssignment
        fields = [
            'id',
            'employee',
            'employee_name',
            'site',
            'site_name',
            'project_name',
            'assigned_from',
            'assigned_until',
            'is_active',
            'assigned_at',
        ]

        read_only_fields = ['id', 'assigned_at']

    def validate(self, attrs):
        employee = attrs.get(
            'employee',
            getattr(self.instance, 'employee', None)
        )

        site = attrs.get(
            'site',
            getattr(self.instance, 'site', None)
        )

        assigned_from = attrs.get(
            'assigned_from',
            getattr(self.instance, 'assigned_from', None)
        )

        assigned_until = attrs.get(
            'assigned_until',
            getattr(self.instance, 'assigned_until', None)
        )

        if employee and site:
            if employee.company_id != site.project.company_id:
                raise serializers.ValidationError(
                    'The employee and construction site must belong to the same company.'
                )

        if assigned_from and assigned_until:
            if assigned_until < assigned_from:
                raise serializers.ValidationError({
                    'assigned_until': 'The end date cannot be before the start date.'
                })

        return attrs
