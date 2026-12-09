
from rest_framework import serializers

from .models import ReportDefinition, ReportGeneration


class ReportDefinitionSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(
        source="company.name",
        read_only=True
    )
    created_by_name = serializers.CharField(
        source="created_by.user.username",
        read_only=True
    )

    class Meta:
        model = ReportDefinition
        fields = "__all__"
        read_only_fields = ["created_at", "created_by"]

    def validate_name(self, value):
        return value.strip()


class ReportGenerationSerializer(serializers.ModelSerializer):
    report_name = serializers.CharField(
        source="definition.name",
        read_only=True
    )
    generated_by_name = serializers.CharField(
        source="generated_by.user.username",
        read_only=True
    )

    class Meta:
        model = ReportGeneration
        fields = "__all__"
        read_only_fields = [
            "generated_by",
            "status",
            "output_file",
            "error_message",
            "generated_at",
            "completed_at",
        ]

    def validate(self, attrs):
        date_from = attrs.get(
            "date_from",
            self.instance.date_from if self.instance else None
        )
        date_to = attrs.get(
            "date_to",
            self.instance.date_to if self.instance else None
        )

        if date_from and date_to and date_to < date_from:
            raise serializers.ValidationError({
                "date_to": "End date cannot be before start date."
            })

        return attrs
