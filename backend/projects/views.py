
from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied

from .models import Project, ConstructionSite
from .serializers import (
    ProjectSerializer,
    ConstructionSiteSerializer
)
from companies.models import CompanyMember


class ProjectListCreateView(generics.ListCreateAPIView):

    serializer_class = ProjectSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Project.objects.filter(
            company__companymember__user=self.request.user
        ).distinct().select_related(
            'company',
            'project_manager__user'
        )

    def perform_create(self, serializer):
        company = serializer.validated_data['company']

        is_authorized = CompanyMember.objects.filter(
            company=company,
            user=self.request.user,
            role__in=['OWNER', 'EMPLOYER', 'MANAGER']
        ).exists()

        if not is_authorized:
            raise PermissionDenied(
                'You are not authorized to create projects for this company.'
            )

        serializer.save()


class ProjectDetailView(generics.RetrieveUpdateDestroyAPIView):

    serializer_class = ProjectSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Project.objects.filter(
            company__companymember__user=self.request.user
        ).distinct().select_related(
            'company',
            'project_manager__user'
        )

    def update(self, request, *args, **kwargs):
        project = self.get_object()

        is_authorized = CompanyMember.objects.filter(
            company=project.company,
            user=request.user,
            role__in=['OWNER', 'EMPLOYER', 'MANAGER']
        ).exists()

        if not is_authorized:
            raise PermissionDenied(
                'You are not authorized to update this project.'
            )

        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        project = self.get_object()

        is_authorized = CompanyMember.objects.filter(
            company=project.company,
            user=request.user,
            role__in=['OWNER', 'EMPLOYER']
        ).exists()

        if not is_authorized:
            raise PermissionDenied(
                'Only company owners and employers can delete projects.'
            )

        return super().destroy(request, *args, **kwargs)


class ConstructionSiteListCreateView(generics.ListCreateAPIView):

    serializer_class = ConstructionSiteSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ConstructionSite.objects.filter(
            project__company__companymember__user=self.request.user
        ).distinct().select_related(
            'project',
            'site_manager__user'
        )

    def perform_create(self, serializer):
        project = serializer.validated_data['project']

        is_authorized = CompanyMember.objects.filter(
            company=project.company,
            user=self.request.user,
            role__in=['OWNER', 'EMPLOYER', 'MANAGER']
        ).exists()

        if not is_authorized:
            raise PermissionDenied(
                'You are not authorized to create sites for this project.'
            )

        serializer.save()


class ConstructionSiteDetailView(generics.RetrieveUpdateDestroyAPIView):

    serializer_class = ConstructionSiteSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ConstructionSite.objects.filter(
            project__company__companymember__user=self.request.user
        ).distinct().select_related(
            'project',
            'site_manager__user'
        )

    def update(self, request, *args, **kwargs):
        site = self.get_object()

        is_authorized = CompanyMember.objects.filter(
            company=site.project.company,
            user=request.user,
            role__in=['OWNER', 'EMPLOYER', 'MANAGER']
        ).exists()

        if not is_authorized:
            raise PermissionDenied(
                'You are not authorized to update this construction site.'
            )

        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        site = self.get_object()

        is_authorized = CompanyMember.objects.filter(
            company=site.project.company,
            user=request.user,
            role__in=['OWNER', 'EMPLOYER']
        ).exists()

        if not is_authorized:
            raise PermissionDenied(
                'Only company owners and employers can delete construction sites.'
            )

        return super().destroy(request, *args, **kwargs)
