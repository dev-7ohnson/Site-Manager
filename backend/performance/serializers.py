
from rest_framework import serializers

from .models import (
    PerformanceCriterion,
    PerformanceReview,
    PerformanceScore,
)


class PerformanceCriterionSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(
        source="company.name",
        read_only=True
    )

    class Meta:
        model = PerformanceCriterion
        fields = "__all__"
        read_only_fields = ["created_at"]

    def validate_weight(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                "Criterion weight must be greater than zero."
            )
        return value


class PerformanceReviewSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(
        source="employee.full_name",
        read_only=True
    )
    reviewer_name = serializers.CharField(
        source="reviewer.user.username",
        read_only=True
    )

    class Meta:
        model = PerformanceReview
        fields = "__all__"
        read_only_fields = [
            "reviewer",
            "status",
            "reviewed_at",
            "updated_at",
        ]

    def validate(self, attrs):
        start = attrs.get(
            "review_period_start",
            self.instance.review_period_start if self.instance else None
        )
        end = attrs.get(
            "review_period_end",
            self.instance.review_period_end if self.instance else None
        )

        if start and end and end < start:
            raise serializers.ValidationError({
                "review_period_end":
                    "Review end date cannot be before its start date."
            })

        score = attrs.get(
            "overall_score",
            self.instance.overall_score if self.instance else None
        )

        if score is not None and not 0 <= score <= 100:
            raise serializers.ValidationError({
                "overall_score": "Score must be between 0 and 100."
            })

        return attrs


class PerformanceScoreSerializer(serializers.ModelSerializer):
    criterion_name = serializers.CharField(
        source="criterion.name",
        read_only=True
    )

    class Meta:
        model = PerformanceScore
        fields = "__all__"

    def validate_score(self, value):
        if not 0 <= value <= 100:
            raise serializers.ValidationError(
                "Score must be between 0 and 100."
            )
        return value

    def validate(self, attrs):
        review = attrs.get(
            "review",
            self.instance.review if self.instance else None
        )
        criterion = attrs.get(
            "criterion",
            self.instance.criterion if self.instance else None
        )

        if review and criterion:
            if review.employee.company_id != criterion.company_id:
                raise serializers.ValidationError(
                    "The criterion must belong to the employee's company."
                )

        return attrs
