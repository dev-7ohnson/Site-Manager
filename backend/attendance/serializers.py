
from rest_framework import serializers
from .models import (
    AttendanceRecord,
    AttendanceBreak,
    LeaveRequest,
    AttendanceCorrection,
)


class AttendanceRecordSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(
        source='employee.full_name', read_only=True
    )
    site_name = serializers.CharField(
        source='site.name', read_only=True
    )
    verified_by_name = serializers.CharField(
        source='verified_by.user.username', read_only=True
    )

    class Meta:
        model = AttendanceRecord
        fields = '__all__'
        read_only_fields = [
            'verified_by', 'verified_at',
            'created_at', 'updated_at',
        ]

    def validate(self, attrs):
        employee = attrs.get(
            'employee',
            self.instance.employee if self.instance else None
        )
        site = attrs.get(
            'site',
            self.instance.site if self.instance else None
        )
        assignment = attrs.get(
            'assignment',
            self.instance.assignment if self.instance else None
        )
        clock_in = attrs.get(
            'clock_in',
            self.instance.clock_in if self.instance else None
        )
        clock_out = attrs.get(
            'clock_out',
            self.instance.clock_out if self.instance else None
        )

        if employee and site:
            if employee.company_id != site.project.company_id:
                raise serializers.ValidationError(
                    'Employee and site must belong to the same company.'
                )

        if assignment:
            if assignment.employee_id != employee.id:
                raise serializers.ValidationError({
                    'assignment': 'Assignment must belong to this employee.'
                })
            if assignment.site_id != site.id:
                raise serializers.ValidationError({
                    'assignment': 'Assignment must belong to this site.'
                })

        if clock_in and clock_out and clock_out <= clock_in:
            raise serializers.ValidationError({
                'clock_out': 'Clock-out must be after clock-in.'
            })

        return attrs


class AttendanceBreakSerializer(serializers.ModelSerializer):
    class Meta:
        model = AttendanceBreak
        fields = '__all__'
        read_only_fields = ['created_at']

    def validate(self, attrs):
        start = attrs.get(
            'break_start',
            self.instance.break_start if self.instance else None
        )
        end = attrs.get(
            'break_end',
            self.instance.break_end if self.instance else None
        )

        if start and end and end <= start:
            raise serializers.ValidationError({
                'break_end': 'Break end must be after break start.'
            })

        return attrs


class LeaveRequestSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(
        source='employee.full_name', read_only=True
    )

    class Meta:
        model = LeaveRequest
        fields = '__all__'
        read_only_fields = [
            'status', 'reviewed_by',
            'reviewed_at', 'review_notes', 'created_at',
        ]

    def validate(self, attrs):
        start = attrs.get(
            'start_date',
            self.instance.start_date if self.instance else None
        )
        end = attrs.get(
            'end_date',
            self.instance.end_date if self.instance else None
        )

        if start and end and end < start:
            raise serializers.ValidationError({
                'end_date': 'Leave end date cannot be before start date.'
            })

        return attrs


class AttendanceCorrectionSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(
        source='attendance.employee.full_name', read_only=True
    )

    class Meta:
        model = AttendanceCorrection
        fields = '__all__'
        read_only_fields = [
            'requested_by', 'status', 'reviewed_by',
            'reviewed_at', 'review_notes', 'created_at',
        ]

    def validate(self, attrs):
        clock_in = attrs.get('requested_clock_in')
        clock_out = attrs.get('requested_clock_out')

        if clock_in and clock_out and clock_out <= clock_in:
            raise serializers.ValidationError(
                'Corrected clock-out must be after clock-in.'
            )

        return attrs
