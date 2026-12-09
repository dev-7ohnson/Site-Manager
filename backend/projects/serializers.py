
from rest_framework import serializers
from .models import Project, ConstructionSite
from companies.models import CompanyMember


class ProjectSerializer(serializers.ModelSerializer):

    company_name = serializers.CharField(
        source='company.name',
        read_only=True
    )

    project_manager_name = serializers.SerializerMethodField()

    class Meta:
        model = Project
        fields = [
            'id',
            'company',
            'company_name',
            'name',
            'project_code',
            'description',
            'location',
            'start_date',
            'expected_completion_date',
            'actual_completion_date',
            'budget',
            'project_manager',
            'project_manager_name',
            'status',
            'created_at',
            'updated_at',
        ]

        read_only_fields = [
            'id',
            'created_at',
            'updated_at',
        ]

    def get_project_manager_name(self, obj):
        if obj.project_manager:
            return obj.project_manager.user.get_full_name() or obj.project_manager.user.username
        return None

    def validate(self, attrs):
        company = attrs.get(
            'company',
            getattr(self.instance, 'company', None)
        )

        project_manager = attrs.get(
            'project_manager',
            getattr(self.instance, 'project_manager', None)
        )

        if project_manager and project_manager.company_id != company.id:
            raise serializers.ValidationError(
                'The project manager must belong to the selected company.'
            )

        start_date = attrs.get(
            'start_date',
            getattr(self.instance, 'start_date', None)
        )

        expected_date = attrs.get(
            'expected_completion_date',
            getattr(self.instance, 'expected_completion_date', None)
        )

        if start_date and expected_date and expected_date < start_date:
            raise serializers.ValidationError(
                'Expected completion date cannot be before the start date.'
            )

        return attrs


class ConstructionSiteSerializer(serializers.ModelSerializer):

    project_name = serializers.CharField(
        source='project.name',
        read_only=True
    )

    site_manager_name = serializers.SerializerMethodField()

    class Meta:
        model = ConstructionSite
        fields = [
            'id',
            'project',
            'project_name',
            'name',
            'site_code',
            'address',
            'site_manager',
            'site_manager_name',
            'status',
            'created_at',
        ]

        read_only_fields = [
            'id',
            'created_at',
        ]

    def get_site_manager_name(self, obj):
        if obj.site_manager:
            return obj.site_manager.user.get_full_name() or obj.site_manager.user.username
        return None

    def validate(self, attrs):
        project = attrs.get(
            'project',
            getattr(self.instance, 'project', None)
        )

        site_manager = attrs.get(
            'site_manager',
            getattr(self.instance, 'site_manager', None)
        )

        if site_manager and project and site_manager.company_id != project.company_id:
            raise serializers.ValidationError(
                'The site manager must belong to the project company.'
            )

        return attrs
