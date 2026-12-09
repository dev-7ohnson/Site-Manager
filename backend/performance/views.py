
from django.shortcuts import get_object_or_404

from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from companies.models import CompanyMember
from employees.models import Employee

from .models import (
    PerformanceCriterion,
    PerformanceReview,
    PerformanceScore,
)
from .serializers import (
    PerformanceCriterionSerializer,
    PerformanceReviewSerializer,
    PerformanceScoreSerializer,
)


MANAGEMENT_ROLES = ["OWNER", "EMPLOYER", "MANAGER"]


def managed_company_ids(user):
    return CompanyMember.objects.filter(
        user=user,
        role__in=MANAGEMENT_ROLES
    ).values_list("company_id", flat=True)


def require_management(user, company):
    membership = CompanyMember.objects.filter(
        user=user,
        company=company,
        role__in=MANAGEMENT_ROLES
    ).first()

    if not membership:
        raise PermissionDenied(
            "You do not have permission to manage performance reviews."
        )

    return membership


class PerformanceCriterionListCreateView(generics.ListCreateAPIView):
    serializer_class = PerformanceCriterionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PerformanceCriterion.objects.filter(
            company_id__in=managed_company_ids(self.request.user)
        ).select_related("company").order_by("name")

    def perform_create(self, serializer):
        company_id = self.request.data.get("company")

        if not company_id:
            raise ValidationError({
                "company": "Company is required."
            })

        membership = CompanyMember.objects.filter(
            user=self.request.user,
            company_id=company_id,
            role__in=MANAGEMENT_ROLES
        ).first()

        if not membership:
            raise PermissionDenied(
                "You cannot create criteria for this company."
            )

        serializer.save(company=membership.company)


class PerformanceCriterionDetailView(
    generics.RetrieveUpdateDestroyAPIView
):
    serializer_class = PerformanceCriterionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PerformanceCriterion.objects.filter(
            company_id__in=managed_company_ids(self.request.user)
        )

    def perform_update(self, serializer):
        require_management(
            self.request.user,
            serializer.instance.company
        )
        serializer.save()

    def perform_destroy(self, instance):
        require_management(self.request.user, instance.company)
        instance.delete()


class PerformanceReviewListCreateView(generics.ListCreateAPIView):
    serializer_class = PerformanceReviewSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PerformanceReview.objects.filter(
            employee__company_id__in=managed_company_ids(
                self.request.user
            )
        ).select_related(
            "employee",
            "reviewer",
            "reviewer__user",
            "project",
            "site",
        ).order_by("-reviewed_at")

    def perform_create(self, serializer):
        employee_id = self.request.data.get("employee")

        if not employee_id:
            raise ValidationError({
                "employee": "Employee is required."
            })

        employee = get_object_or_404(
            Employee.objects.select_related("company"),
            pk=employee_id
        )

        reviewer = require_management(
            self.request.user,
            employee.company
        )

        serializer.save(
            employee=employee,
            reviewer=reviewer,
            status="DRAFT",
        )


class PerformanceReviewDetailView(
    generics.RetrieveUpdateDestroyAPIView
):
    serializer_class = PerformanceReviewSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PerformanceReview.objects.filter(
            employee__company_id__in=managed_company_ids(
                self.request.user
            )
        ).select_related("employee", "reviewer")

    def perform_update(self, serializer):
        review = serializer.instance
        require_management(
            self.request.user,
            review.employee.company
        )

        if review.status in ["APPROVED", "REJECTED"]:
            raise ValidationError(
                "A finalized review cannot be edited."
            )

        serializer.save()

    def perform_destroy(self, instance):
        require_management(
            self.request.user,
            instance.employee.company
        )

        if instance.status == "APPROVED":
            raise ValidationError(
                "An approved review cannot be deleted."
            )

        instance.delete()


class PerformanceScoreListCreateView(generics.ListCreateAPIView):
    serializer_class = PerformanceScoreSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return PerformanceScore.objects.filter(
            review__employee__company_id__in=managed_company_ids(
                self.request.user
            )
        ).select_related(
            "review",
            "review__employee",
            "criterion",
        )

    def perform_create(self, serializer):
        review_id = self.request.data.get("review")

        if not review_id:
            raise ValidationError({
                "review": "Performance review is required."
            })

        review = get_object_or_404(
            PerformanceReview.objects.select_related(
                "employee",
                "employee__company"
            ),
            pk=review_id
        )

        require_management(
            self.request.user,
            review.employee.company
        )

        if review.status in ["APPROVED", "REJECTED"]:
            raise ValidationError(
                "Scores cannot be added to a finalized review."
            )

        serializer.save(review=review)


class PerformanceReviewStatusView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        review = get_object_or_404(
            PerformanceReview.objects.select_related(
                "employee",
                "employee__company"
            ),
            pk=pk,
            employee__company_id__in=managed_company_ids(request.user)
        )

        membership = require_management(
            request.user,
            review.employee.company
        )

        new_status = request.data.get("status")

        if new_status not in ["SUBMITTED", "APPROVED", "REJECTED"]:
            raise ValidationError({
                "status":
                    "Choose SUBMITTED, APPROVED or REJECTED."
            })

        if review.status in ["APPROVED", "REJECTED"]:
            raise ValidationError(
                "This review has already been finalized."
            )

        if new_status == "APPROVED" and review.reviewer_id != membership.id:
            raise PermissionDenied(
                "Only the assigned reviewer can approve this review."
            )

        review.status = new_status
        review.save(update_fields=["status", "updated_at"])

        return Response(
            PerformanceReviewSerializer(review).data,
            status=status.HTTP_200_OK
        )
