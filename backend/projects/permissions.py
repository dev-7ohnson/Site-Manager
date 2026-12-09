
from rest_framework.permissions import BasePermission
from companies.models import CompanyMember


class IsCompanyProjectMember(BasePermission):
    """
    Allows access only to members of the project company.
    """

    def has_object_permission(self, request, view, obj):
        project = obj.project if hasattr(obj, 'project') else obj

        return CompanyMember.objects.filter(
            company=project.company,
            user=request.user
        ).exists()


class CanManageProjects(BasePermission):
    """
    Only owners, employers and managers can manage projects.
    """

    def has_object_permission(self, request, view, obj):
        project = obj.project if hasattr(obj, 'project') else obj

        return CompanyMember.objects.filter(
            company=project.company,
            user=request.user,
            role__in=['OWNER', 'EMPLOYER', 'MANAGER']
        ).exists()
