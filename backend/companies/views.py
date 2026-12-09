
from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied

from .models import Company, CompanyMember
from .serializers import (
    CompanySerializer,
    CompanyCreateSerializer,
    CompanyMemberSerializer,
)


class CompanyCreateView(generics.CreateAPIView):
    serializer_class = CompanyCreateSerializer
    permission_classes = [permissions.IsAuthenticated]


class CompanyListView(generics.ListAPIView):
    serializer_class = CompanySerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Company.objects.filter(
            companymember__user=self.request.user
        ).distinct()


class CompanyDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = CompanySerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Company.objects.filter(
            companymember__user=self.request.user
        ).distinct()

    def update(self, request, *args, **kwargs):
        company = self.get_object()

        is_owner = CompanyMember.objects.filter(
            company=company,
            user=request.user,
            role='OWNER'
        ).exists()

        if not is_owner:
            raise PermissionDenied(
                "Only the company owner can update company information."
            )

        return super().update(request, *args, **kwargs)


class CompanyMemberListView(generics.ListAPIView):
    serializer_class = CompanyMemberSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        company_id = self.kwargs['company_id']

        is_member = CompanyMember.objects.filter(
            company_id=company_id,
            user=self.request.user
        ).exists()

        if not is_member:
            raise PermissionDenied(
                "You do not belong to this company."
            )

        return CompanyMember.objects.filter(
            company_id=company_id
        ).select_related(
            'user',
            'company'
        ).order_by('id')
