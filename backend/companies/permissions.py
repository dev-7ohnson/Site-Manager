
from rest_framework.permissions import BasePermission


class IsCompanyMember(BasePermission):
    """
    Allows access only to users who belong to the company.
    """

    def has_object_permission(self, request, view, obj):
        company = obj

        if hasattr(obj, 'company'):
            company = obj.company

        return company.members.filter(
            user=request.user
        ).exists()


class IsCompanyOwner(BasePermission):
    """
    Allows access only to company owners.
    """

    def has_object_permission(self, request, view, obj):
        company = obj

        if hasattr(obj, 'company'):
            company = obj.company

        return company.members.filter(
            user=request.user,
            role='OWNER'
        ).exists()
