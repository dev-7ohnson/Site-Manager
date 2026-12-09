
from rest_framework import serializers

from .models import Task, TaskAssignment, TaskProgress


class TaskSerializer(serializers.ModelSerializer):

    project_name = serializers.CharField(
        source='project.name',
        read_only=True
    )

    site_name = serializers.CharField(
        source='site.name',
        read_only=True
    )

    creator_name = serializers.CharField(
        source='created_by.user.username',
        read_only=True
    )

    class Meta:
        model = Task
        fields = [
            'id',
            'project',
            'project_name',
            'site',
            'site_name',
            'title',
            'description',
            'priority',
            'status',
            'start_date',
            'due_date',
            'estimated_hours',
            'created_by',
            'creator_name',
            'created_at',
            'updated_at',
        ]

        read_only_fields = [
            'id',
            'created_by',
            'created_at',
            'updated_at',
        ]

    def validate(self, attrs):
        project = attrs.get(
            'project',
            getattr(self.instance, 'project', None)
        )

        site = attrs.get(
            'site',
            getattr(self.instance, 'site', None)
        )

        start_date = attrs.get(
            'start_date',
            getattr(self.instance, 'start_date', None)
        )

        due_date = attrs.get(
            'due_date',
            getattr(self.instance, 'due_date', None)
        )

        if site and project and site.project_id != project.id:
            raise serializers.ValidationError({
                'site': 'The selected site must belong to the selected project.'
            })

        if start_date and due_date and due_date < start_date:
            raise serializers.ValidationError({
                'due_date': 'The due date cannot be before the start date.'
            })
        if self.instance and project:
            if project.company_id != self.instance.project.company_id:
                raise serializers.ValidationError({
                    'project': 'A task cannot be moved to another company.'
                })

        return attrs


class TaskAssignmentSerializer(serializers.ModelSerializer):

    employee_name = serializers.CharField(
        source='employee.full_name',
        read_only=True
    )

    task_title = serializers.CharField(
        source='task.title',
        read_only=True
    )

    assigned_by_name = serializers.CharField(
        source='assigned_by.user.username',
        read_only=True
    )

    class Meta:
        model = TaskAssignment
        fields = [
            'id',
            'task',
            'task_title',
            'employee',
            'employee_name',
            'assigned_by',
            'assigned_by_name',
            'assigned_at',
            'is_active',
            'notes',
        ]

        read_only_fields = [
            'id',
            'assigned_by',
            'assigned_at',
        ]

    def validate(self, attrs):
        task = attrs.get(
            'task',
            getattr(self.instance, 'task', None)
        )

        employee = attrs.get(
            'employee',
            getattr(self.instance, 'employee', None)
        )

        if task and employee:
            if task.project.company_id != employee.company_id:
                raise serializers.ValidationError(
                    'The employee must belong to the same company as the task.'
                )

        return attrs


class TaskProgressSerializer(serializers.ModelSerializer):

    employee_name = serializers.CharField(
        source='assignment.employee.full_name',
        read_only=True
    )

    task_title = serializers.CharField(
        source='assignment.task.title',
        read_only=True
    )

    class Meta:
        model = TaskProgress
        fields = [
            'id',
            'assignment',
            'employee_name',
            'task_title',
            'progress_percentage',
            'work_description',
            'hours_worked',
            'review_status',
            'submitted_at',
            'reviewed_by',
            'reviewed_at',
            'review_notes',
        ]

        read_only_fields = [
            'id',
            'review_status',
            'submitted_at',
            'reviewed_by',
            'reviewed_at',
            'review_notes',
        ]

    def validate(self, attrs):
        percentage = attrs.get(
            'progress_percentage',
            getattr(self.instance, 'progress_percentage', None)
        )

        hours = attrs.get(
            'hours_worked',
            getattr(self.instance, 'hours_worked', 0)
        )

        if percentage is not None and percentage > 100:
            raise serializers.ValidationError({
                'progress_percentage': 'Progress cannot exceed 100%.'
            })

        if hours is not None and hours < 0:
            raise serializers.ValidationError({
                'hours_worked': 'Hours worked cannot be negative.'
            })

        return attrs


class TaskProgressReviewSerializer(serializers.ModelSerializer):

    class Meta:
        model = TaskProgress
        fields = [
            'review_status',
            'review_notes',
            'reviewed_by',
            'reviewed_at',
        ]

        read_only_fields = [
            'reviewed_by',
            'reviewed_at',
        ]

    def validate_review_status(self, value):
        if value not in ['APPROVED', 'REJECTED']:
            raise serializers.ValidationError(
                'A progress review must be APPROVED or REJECTED.'
            )

        return value
