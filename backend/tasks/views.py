from rest_framework.response import Response
from django.db.models import Q
from django.utils import timezone
from django.shortcuts import get_object_or_404

from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied

from companies.models import CompanyMember

from .models import Task, TaskAssignment, TaskProgress

from .serializers import (
    TaskSerializer,
    TaskAssignmentSerializer,
    TaskProgressSerializer,
    TaskProgressReviewSerializer,
)


MANAGEMENT_ROLES = ['OWNER', 'EMPLOYER', 'MANAGER']
DELETE_ROLES = ['OWNER', 'EMPLOYER']


def get_membership(user, company):
    return get_object_or_404(
        CompanyMember,
        user=user,
        company=company
    )


def check_role(user, company, roles):
    return CompanyMember.objects.filter(
        user=user,
        company=company,
        role__in=roles
    ).exists()


def require_role(user, company, roles):
    if not check_role(user, company, roles):
        raise PermissionDenied(
            'You are not authorized to perform this action.'
        )


# TASK LIST AND CREATION

class TaskListCreateView(generics.ListCreateAPIView):

    serializer_class = TaskSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        queryset = Task.objects.filter(
            project__company__companymember__user=self.request.user
        ).distinct().select_related(
            'project',
            'site',
            'created_by__user'
        )

        project_id = self.request.query_params.get('project')
        site_id = self.request.query_params.get('site')
        status = self.request.query_params.get('status')
        priority = self.request.query_params.get('priority')

        if project_id:
            queryset = queryset.filter(project_id=project_id)

        if site_id:
            queryset = queryset.filter(site_id=site_id)

        if status:
            queryset = queryset.filter(status=status.upper())

        if priority:
            queryset = queryset.filter(priority=priority.upper())

        return queryset

    def perform_create(self, serializer):
        project = serializer.validated_data['project']

        require_role(
            self.request.user,
            project.company,
            MANAGEMENT_ROLES
        )

        membership = get_membership(
            self.request.user,
            project.company
        )

        serializer.save(created_by=membership)


# TASK DETAILS

class TaskDetailView(generics.RetrieveUpdateDestroyAPIView):

    serializer_class = TaskSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Task.objects.filter(
            project__company__companymember__user=self.request.user
        ).distinct().select_related(
            'project',
            'site',
            'created_by__user'
        )

    def update(self, request, *args, **kwargs):
        task = self.get_object()

        require_role(
            request.user,
            task.project.company,
            MANAGEMENT_ROLES
        )

        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        task = self.get_object()

        require_role(
            request.user,
            task.project.company,
            DELETE_ROLES
        )

        return super().destroy(request, *args, **kwargs)


# TASK ASSIGNMENTS

class TaskAssignmentListCreateView(generics.ListCreateAPIView):

    serializer_class = TaskAssignmentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        queryset = TaskAssignment.objects.filter(
            task__project__company__companymember__user=self.request.user
        ).distinct().select_related(
            'task',
            'employee',
            'assigned_by__user'
        )

        task_id = self.request.query_params.get('task')
        employee_id = self.request.query_params.get('employee')
        active = self.request.query_params.get('active')

        if task_id:
            queryset = queryset.filter(task_id=task_id)

        if employee_id:
            queryset = queryset.filter(employee_id=employee_id)

        if active is not None:
            queryset = queryset.filter(
                is_active=active.lower() == 'true'
            )

        return queryset

    def perform_create(self, serializer):
        task = serializer.validated_data['task']
        employee = serializer.validated_data['employee']

        if employee.company_id != task.project.company_id:
            raise PermissionDenied(
                'The employee must belong to the task company.'
            )

        require_role(
            self.request.user,
            task.project.company,
            MANAGEMENT_ROLES
        )

        membership = get_membership(
            self.request.user,
            task.project.company
        )

        serializer.save(assigned_by=membership)


class TaskAssignmentDetailView(
    generics.RetrieveUpdateDestroyAPIView
):

    serializer_class = TaskAssignmentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return TaskAssignment.objects.filter(
            task__project__company__companymember__user=self.request.user
        ).distinct().select_related(
            'task',
            'employee',
            'assigned_by__user'
        )

    def update(self, request, *args, **kwargs):
        assignment = self.get_object()

        require_role(
            request.user,
            assignment.task.project.company,
            MANAGEMENT_ROLES
        )

        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        assignment = self.get_object()

        require_role(
            request.user,
            assignment.task.project.company,
            DELETE_ROLES
        )

        return super().destroy(request, *args, **kwargs)


# EMPLOYEE PROGRESS SUBMISSIONS

class TaskProgressListCreateView(generics.ListCreateAPIView):

    serializer_class = TaskProgressSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        # Employees see their own submissions.
        # Managers can see submissions for their companies.
        queryset = TaskProgress.objects.filter(
            Q(assignment__employee__membership__user=user) |
            Q(
                assignment__task__project__company__companymember__user=user,
                assignment__task__project__company__companymember__role__in=MANAGEMENT_ROLES
            )
        ).distinct().select_related(
            'assignment__employee',
            'assignment__task',
            'reviewed_by__user'
        )

        assignment_id = self.request.query_params.get('assignment')
        review_status = self.request.query_params.get('review_status')

        if assignment_id:
            queryset = queryset.filter(
                assignment_id=assignment_id
            )

        if review_status:
            queryset = queryset.filter(
                review_status=review_status.upper()
            )

        return queryset

    def perform_create(self, serializer):
        assignment = serializer.validated_data['assignment']

        if not assignment.is_active:
            raise PermissionDenied(
                'You cannot submit progress for an inactive assignment.'
            )

        if not assignment.employee.membership_id:
            raise PermissionDenied(
                'This employee has no linked login account.'
            )

        if assignment.employee.membership.user_id != self.request.user.id:
            raise PermissionDenied(
                'You can only submit progress for your own assignments.'
            )

        serializer.save()


# PROGRESS REVIEW

class TaskProgressReviewView(generics.UpdateAPIView):

    serializer_class = TaskProgressReviewSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['patch', 'put', 'head', 'options']

    def get_queryset(self):
        return TaskProgress.objects.filter(
            assignment__task__project__company__companymember__user=self.request.user
        ).distinct().select_related(
            'assignment__task__project',
            'reviewed_by__user'
        )

    def update(self, request, *args, **kwargs):
        progress = self.get_object()

        company = progress.assignment.task.project.company

        require_role(
            request.user,
            company,
            MANAGEMENT_ROLES
        )

        if progress.review_status != 'PENDING':
            raise PermissionDenied(
                'This progress submission has already been reviewed.'
            )

        serializer = self.get_serializer(
            progress,
            data=request.data,
            partial=True
        )

        serializer.is_valid(raise_exception=True)

        membership = get_membership(request.user, company)

        serializer.save(
            reviewed_by=membership,
            reviewed_at=timezone.now()
        )

        return Response(serializer.data)

