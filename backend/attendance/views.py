
from django.utils import timezone
from django.shortcuts import get_object_or_404
from django.db.models import Q

from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from companies.models import CompanyMember
from employees.models import Employee

from .models import (
    AttendanceRecord,
    AttendanceBreak,
    LeaveRequest,
    AttendanceCorrection,
)

from .serializers import (
    AttendanceRecordSerializer,
    AttendanceBreakSerializer,
    LeaveRequestSerializer,
    AttendanceCorrectionSerializer,
)


MANAGEMENT_ROLES = ['OWNER', 'EMPLOYER', 'MANAGER']


def membership_for(user, company):
    return get_object_or_404(
        CompanyMember, user=user, company=company
    )


def is_manager(user, company):
    return CompanyMember.objects.filter(
        user=user,
        company=company,
        role__in=MANAGEMENT_ROLES
    ).exists()


def require_manager(user, company):
    if not is_manager(user, company):
        raise PermissionDenied(
            'You do not have permission to manage attendance.'
        )


def employee_for_user(user):
    return get_object_or_404(
        Employee.objects.select_related('membership'),
        membership__user=user
    )


class AttendanceListCreateView(generics.ListCreateAPIView):
    serializer_class = AttendanceRecordSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = AttendanceRecord.objects.filter(
            employee__company__companymember__user=self.request.user
        ).select_related('employee', 'site', 'site__project')

        if not is_manager_for_any_company(self.request.user):
            qs = qs.filter(employee__membership__user=self.request.user)

        for field in ['employee', 'site', 'status']:
            value = self.request.query_params.get(field)
            if value:
                qs = qs.filter(**{field: value})

        date = self.request.query_params.get('date')
        if date:
            qs = qs.filter(attendance_date=date)

        return qs.order_by('-attendance_date')

    def perform_create(self, serializer):
        employee = serializer.validated_data['employee']
        require_manager(self.request.user, employee.company)
        serializer.save()

    def perform_update(self, serializer):
        employee = serializer.instance.employee
        require_manager(self.request.user, employee.company)
        serializer.save()


def is_manager_for_any_company(user):
    return CompanyMember.objects.filter(
        user=user, role__in=MANAGEMENT_ROLES
    ).exists()


class AttendanceDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = AttendanceRecordSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return AttendanceRecord.objects.filter(
            employee__company__companymember__user=self.request.user
        )

    def perform_update(self, serializer):
        require_manager(
            self.request.user, serializer.instance.employee.company
        )
        serializer.save()

    def perform_destroy(self, instance):
        require_manager(self.request.user, instance.employee.company)
        instance.delete()


class AttendanceBreakListCreateView(generics.ListCreateAPIView):
    serializer_class = AttendanceBreakSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return AttendanceBreak.objects.filter(
            attendance__employee__company__companymember__user=self.request.user
        ).select_related('attendance')

    def perform_create(self, serializer):
        attendance = serializer.validated_data['attendance']
        require_manager(self.request.user, attendance.employee.company)
        serializer.save()


class LeaveRequestListCreateView(generics.ListCreateAPIView):
    serializer_class = LeaveRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = LeaveRequest.objects.filter(
            employee__company__companymember__user=self.request.user
        ).select_related('employee')

        if not is_manager_for_any_company(self.request.user):
            qs = qs.filter(employee__membership__user=self.request.user)

        status = self.request.query_params.get('status')
        if status:
            qs = qs.filter(status=status)

        return qs.order_by('-created_at')

    def perform_create(self, serializer):
        employee = employee_for_user(self.request.user)
        serializer.save(employee=employee)


class LeaveRequestReviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        leave = get_object_or_404(
            LeaveRequest.objects.filter(
                employee__company__companymember__user=request.user
            ),
            pk=pk
        )

        require_manager(request.user, leave.employee.company)

        if leave.status != 'PENDING':
            raise PermissionDenied(
                'Only pending leave requests can be reviewed.'
            )

        status = request.data.get('status')
        if status not in ['APPROVED', 'REJECTED']:
            raise PermissionDenied(
                'Status must be APPROVED or REJECTED.'
            )

        leave.status = status
        leave.review_notes = request.data.get('review_notes', '')
        leave.reviewed_by = membership_for(
            request.user, leave.employee.company
        )
        leave.reviewed_at = timezone.now()
        leave.save()

        return Response(LeaveRequestSerializer(leave).data)


class AttendanceCorrectionListCreateView(generics.ListCreateAPIView):
    serializer_class = AttendanceCorrectionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = AttendanceCorrection.objects.filter(
            attendance__employee__company__companymember__user=self.request.user
        ).select_related('attendance', 'requested_by')

        if not is_manager_for_any_company(self.request.user):
            qs = qs.filter(
                attendance__employee__membership__user=self.request.user
            )

        return qs

    def perform_create(self, serializer):
        employee = employee_for_user(self.request.user)
        attendance = serializer.validated_data['attendance']

        if attendance.employee_id != employee.id:
            raise PermissionDenied(
                'You can only request corrections to your own attendance.'
            )

        serializer.save(requested_by=employee)


class AttendanceCorrectionReviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        correction = get_object_or_404(
            AttendanceCorrection.objects.filter(
                attendance__employee__company__companymember__user=request.user
            ),
            pk=pk
        )

        company = correction.attendance.employee.company
        require_manager(request.user, company)

        if correction.status != 'PENDING':
            raise PermissionDenied(
                'Only pending corrections can be reviewed.'
            )

        status = request.data.get('status')
        if status not in ['APPROVED', 'REJECTED']:
            raise PermissionDenied(
                'Status must be APPROVED or REJECTED.'
            )

        correction.status = status
        correction.review_notes = request.data.get('review_notes', '')
        correction.reviewed_by = membership_for(request.user, company)
        correction.reviewed_at = timezone.now()

        if status == 'APPROVED':
            attendance = correction.attendance
            if correction.requested_clock_in:
                attendance.clock_in = correction.requested_clock_in
            if correction.requested_clock_out:
                attendance.clock_out = correction.requested_clock_out
            attendance.save()

        correction.save()

        return Response(
            AttendanceCorrectionSerializer(correction).data
        )
