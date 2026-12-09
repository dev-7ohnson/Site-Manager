
from rest_framework.permissions import BasePermission
from companies.models import CompanyMember


class IsCompanyEmployeeMember(BasePermission):
    """
    Allows access only to members of the employee's company.
    """

    def has_object_permission(self, request, view, obj):
        if hasattr(obj, 'company'):
            company = obj.company
        elif hasattr(obj, 'project'):
            company = obj.project.company
        else:
            company = obj.employee.company

        return CompanyMember.objects.filter(
            company=company,
            user=request.user
        ).exists()


class CanManageEmployees(BasePermission):
    """
    Only owners, employers and managers can manage employee records.
    """

    def has_object_permission(self, request, view, obj):
        if hasattr(obj, 'company'):
            company = obj.company
        elif hasattr(obj, 'project'):
            company = obj.project.company
        else:
            company = obj.employee.company

        return CompanyMember.objects.filter(
            company=company,
            user=request.user,
            role__in=['OWNER', 'EMPLOYER', 'MANAGER']
        ).exists()
