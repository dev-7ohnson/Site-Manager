
from rest_framework.permissions import BasePermission


class IsTaskCompanyMember(BasePermission):
    def has_object_permission(self, request, view, obj):
        if hasattr(obj, 'project'):
            company = obj.project.company
        elif hasattr(obj, 'task'):
            company = obj.task.project.company
        else:
            company = obj.assignment.task.project.company

        return company.companymember_set.filter(
            user=request.user
        ).exists()


class CanManageTasks(BasePermission):
    def has_object_permission(self, request, view, obj):
        if hasattr(obj, 'project'):
            company = obj.project.company
        elif hasattr(obj, 'task'):
            company = obj.task.project.company
        else:
            company = obj.assignment.task.project.company

        return company.companymember_set.filter(
            user=request.user,
            role__in=['OWNER', 'EMPLOYER', 'MANAGER']
        ).exists()
