
from django.shortcuts import get_object_or_404

from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied, ValidationError

from companies.models import CompanyMember

from .models import ReportDefinition, ReportGeneration
from .serializers import (
    ReportDefinitionSerializer,
    ReportGenerationSerializer,
)


MANAGEMENT_ROLES = ["OWNER", "EMPLOYER", "MANAGER"]


def get_company_membership(user, company):
    return CompanyMember.objects.filter(
        user=user,
        company=company
    ).first()


def get_managed_company_ids(user):
    return CompanyMember.objects.filter(
        user=user,
        role__in=MANAGEMENT_ROLES
    ).values_list("company_id", flat=True)


class ReportDefinitionListCreateView(generics.ListCreateAPIView):
    serializer_class = ReportDefinitionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ReportDefinition.objects.filter(
            company_id__in=get_managed_company_ids(self.request.user)
        ).select_related(
            "company", "created_by", "created_by__user"
        ).order_by("-created_at")

    def perform_create(self, serializer):
        company_id = self.request.data.get("company")

        if not company_id:
            raise ValidationError({
                "company": "Company is required."
            })

        membership = get_company_membership(
            self.request.user,
            company_id
        )

        if not membership or membership.role not in MANAGEMENT_ROLES:
            raise PermissionDenied(
                "You cannot create reports for this company."
            )

        serializer.save(
            company=membership.company,
            created_by=membership
        )


class ReportDefinitionDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ReportDefinitionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ReportDefinition.objects.filter(
            company_id__in=get_managed_company_ids(self.request.user)
        )

    def perform_update(self, serializer):
        if not self.request.user.companymember_set.filter(
            company=serializer.instance.company,
            role__in=MANAGEMENT_ROLES
        ).exists():
            raise PermissionDenied(
                "You cannot update this report definition."
            )

        serializer.save()

    def perform_destroy(self, instance):
        if not self.request.user.companymember_set.filter(
            company=instance.company,
            role__in=MANAGEMENT_ROLES
        ).exists():
            raise PermissionDenied(
                "You cannot delete this report definition."
            )

        instance.delete()


class ReportGenerationListCreateView(generics.ListCreateAPIView):
    serializer_class = ReportGenerationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        managed_company_ids = get_managed_company_ids(
            self.request.user
        )

        return ReportGeneration.objects.filter(
            definition__company_id__in=managed_company_ids
        ).select_related(
            "definition",
            "generated_by",
            "generated_by__user",
        ).order_by("-generated_at")

    def perform_create(self, serializer):
        definition_id = self.request.data.get("definition")

        if not definition_id:
            raise ValidationError({
                "definition": "Report definition is required."
            })

        definition = get_object_or_404(
            ReportDefinition.objects.select_related("company"),
            pk=definition_id
        )

        membership = get_company_membership(
            self.request.user,
            definition.company
        )

        if not membership or membership.role not in MANAGEMENT_ROLES:
            raise PermissionDenied(
                "You cannot generate reports for this company."
            )

        if not definition.is_active:
            raise ValidationError(
                "This report definition is inactive."
            )

        serializer.save(
            generated_by=membership,
            status="PENDING"
        )


class ReportGenerationDetailView(generics.RetrieveAPIView):
    serializer_class = ReportGenerationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ReportGeneration.objects.filter(
            definition__company_id__in=get_managed_company_ids(
                self.request.user
            )
        ).select_related(
            "definition",
            "generated_by",
            "generated_by__user",
        )

# ============================================================
# CONSOLIDATED MANAGEMENT REPORT
# ============================================================

from datetime import date
from decimal import Decimal

from django.db.models import Avg, Count, Q, Sum
from django.utils.dateparse import parse_date

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from payments.models import EmployeePayment
from payroll.models import PayrollPeriod
from employees.models import Employee, EmployeeSiteAssignment
from projects.models import Project, ConstructionSite
from tasks.models import Task, TaskAssignment, TaskProgress


def report_money(value):
    """Return monetary values as strings to preserve decimal accuracy."""
    return str(value if value is not None else Decimal("0.00"))


def report_task_stats(task_queryset):
    stats = task_queryset.aggregate(
        total=Count("id"),
        completed=Count("id", filter=Q(status="COMPLETED")),
        in_progress=Count("id", filter=Q(status="IN_PROGRESS")),
        pending=Count("id", filter=Q(status="PENDING")),
    )

    total = stats["total"] or 0
    completed = stats["completed"] or 0

    progress = (
        round((completed / total) * 100, 2)
        if total else 0
    )

    return {
        "total_tasks": total,
        "completed_tasks": completed,
        "in_progress_tasks": stats["in_progress"] or 0,
        "pending_tasks": stats["pending"] or 0,
        "completion_percentage": progress,
    }


class ManagementReportDashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user

        company_ids = list(
            CompanyMember.objects.filter(
                user=user,
                role__in=MANAGEMENT_ROLES
            ).values_list("company_id", flat=True)
        )

        if not company_ids:
            raise PermissionDenied(
                "You do not have management access to any company."
            )

        # ----------------------------------------------------
        # FILTERS
        # ----------------------------------------------------

        date_from = request.query_params.get("date_from")
        date_to = request.query_params.get("date_to")

        if date_from:
            date_from = parse_date(date_from)
            if not date_from:
                raise ValidationError({
                    "date_from": "Use YYYY-MM-DD format."
                })

        if date_to:
            date_to = parse_date(date_to)
            if not date_to:
                raise ValidationError({
                    "date_to": "Use YYYY-MM-DD format."
                })

        if date_from and date_to and date_from > date_to:
            raise ValidationError(
                "The start date cannot be after the end date."
            )

        company_id = request.query_params.get("company")
        employee_id = request.query_params.get("employee")
        project_id = request.query_params.get("project")
        site_id = request.query_params.get("site")

        # Validate numeric IDs before database queries
        if company_id and not company_id.isdigit():
            raise ValidationError({"company": "Invalid company ID."})

        if employee_id and not employee_id.isdigit():
            raise ValidationError({"employee": "Invalid employee ID."})

        if project_id and not project_id.isdigit():
            raise ValidationError({"project": "Invalid project ID."})

        if site_id and not site_id.isdigit():
            raise ValidationError({"site": "Invalid site ID."})

        if company_id:
            if not company_id.isdigit() or int(company_id) not in company_ids:
                raise PermissionDenied("Invalid company selection.")
            company_ids = [int(company_id)]

        employee = None
        if employee_id:
            employee = Employee.objects.filter(
                pk=employee_id,
                company_id__in=company_ids
            ).first()
            if not employee:
                raise ValidationError({"employee": "Employee not found."})

        site = None
        if site_id:
            site = ConstructionSite.objects.filter(
                pk=site_id,
                project__company_id__in=company_ids
            ).select_related("project").first()

            if not site:
                raise ValidationError({"site": "Site not found."})

        project = None
        if project_id:
            project = Project.objects.filter(
                pk=project_id,
                company_id__in=company_ids
            ).first()

            if not project:
                raise ValidationError({"project": "Project not found."})

        if site and project and site.project_id != project.id:
            raise ValidationError(
                "The selected site does not belong to the selected project."
            )


        # ----------------------------------------------------
        # SUCCESSFUL EMPLOYEE PAYMENTS
        # ----------------------------------------------------

        payments = EmployeePayment.objects.filter(
            payroll_record__period__company_id__in=company_ids,
            status="SUCCESS"
        ).select_related(
            "payroll_record__employee",
            "payroll_record__period",
            "payroll_record__period__company"
        ).order_by("-completed_at", "-initiated_at")

        if employee:
            payments = payments.filter(
                payroll_record__employee=employee
            )

        if date_from:
            payments = payments.filter(
                completed_at__date__gte=date_from
            )

        if date_to:
            payments = payments.filter(
                completed_at__date__lte=date_to
            )

        payment_summary = payments.aggregate(
            total_paid=Sum("amount"),
            payment_count=Count("id"),
        )

        total_paid = payment_summary["total_paid"] or Decimal("0.00")

        payment_rows = []

        for payment in payments:
            record = payment.payroll_record
            worker = record.employee
            period = record.period

            payment_rows.append({
                "payment_id": payment.id,
                "employee": worker.full_name,
                "employee_number": worker.employee_number,
                "phone": payment.recipient_phone or worker.phone,
                "amount": report_money(payment.amount),
                "currency": payment.currency,
                "payment_method": payment.payment_method,
                "payment_date": (
                    payment.completed_at.isoformat()
                    if payment.completed_at else None
                ),
                "payroll_period": period.name,
                "period_start": str(period.start_date),
                "period_end": str(period.end_date),
                "company": period.company.name,
                "transaction_reference": (
                    payment.provider_reference
                    or payment.internal_reference
                ),
                "status": payment.status,
            })

        employees_paid = payments.values(
            "payroll_record__employee_id"
        ).distinct().count()

        # ----------------------------------------------------
        # PAYROLL PERIOD REPORT
        # ----------------------------------------------------

        periods = PayrollPeriod.objects.filter(
            company_id__in=company_ids
        ).select_related("company").order_by("-start_date")

        if date_from:
            periods = periods.filter(end_date__gte=date_from)

        if date_to:
            periods = periods.filter(start_date__lte=date_to)

        payroll_rows = []
        payroll_total = Decimal("0.00")
        payroll_paid = Decimal("0.00")

        for period in periods:
            records = period.payroll_records.exclude(
                status="CANCELLED"
            ).select_related("employee")

            if employee:
                records = records.filter(employee=employee)

            period_net = Decimal("0.00")
            period_paid = Decimal("0.00")
            employee_rows = []

            for record in records:
                paid = record.payments.filter(
                    status="SUCCESS"
                ).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")

                outstanding = max(
                    record.net_pay - paid,
                    Decimal("0.00")
                )

                period_net += record.net_pay
                period_paid += paid

                employee_rows.append({
                    "employee": record.employee.full_name,
                    "employee_number": record.employee.employee_number,
                    "net_pay": report_money(record.net_pay),
                    "paid": report_money(paid),
                    "outstanding": report_money(outstanding),
                    "status": record.status,
                })

            payroll_total += period_net
            payroll_paid += period_paid

            payroll_rows.append({
                "period_id": period.id,
                "period": period.name,
                "company": period.company.name,
                "start_date": str(period.start_date),
                "end_date": str(period.end_date),
                "payment_date": (
                    str(period.payment_date)
                    if period.payment_date else None
                ),
                "status": period.status,
                "employee_count": len(employee_rows),
                "total_payroll": report_money(period_net),
                "amount_paid": report_money(period_paid),
                "outstanding": report_money(
                    max(period_net - period_paid, Decimal("0.00"))
                ),
                "employees": employee_rows,
            })

        # ----------------------------------------------------
        # PROJECT AND CONSTRUCTION SITE REPORT
        # ----------------------------------------------------

        projects = Project.objects.filter(
            company_id__in=company_ids
        ).select_related("company", "project_manager")

        if project:
            projects = projects.filter(pk=project.id)

        if site:
            projects = projects.filter(sites=site)

        if date_from:
            projects = projects.filter(
                expected_completion_date__gte=date_from
            )

        if date_to:
            projects = projects.filter(start_date__lte=date_to)

        project_rows = []

        for project_item in projects.distinct().order_by("name"):
            project_tasks = Task.objects.filter(
                project=project_item
            )

            if date_from:
                project_tasks = project_tasks.filter(
                    due_date__gte=date_from
                )

            if date_to:
                project_tasks = project_tasks.filter(
                    start_date__lte=date_to
                )

            task_stats = report_task_stats(project_tasks)

            assigned_employees = TaskAssignment.objects.filter(
                task__in=project_tasks,
                is_active=True
            ).values("employee_id").distinct().count()

            sites = project_item.sites.all()

            if site:
                sites = sites.filter(pk=site.id)

            site_rows = []

            for site_item in sites:
                site_tasks = project_tasks.filter(site=site_item)

                site_rows.append({
                    "site_id": site_item.id,
                    "name": site_item.name,
                    "site_code": site_item.site_code,
                    "address": site_item.address,
                    "status": site_item.status,
                    "assigned_employees": (
                        EmployeeSiteAssignment.objects.filter(
                            site=site_item,
                            is_active=True
                        ).count()
                    ),
                    **report_task_stats(site_tasks),
                })

            approved_progress = TaskProgress.objects.filter(
                assignment__task__project=project_item,
                assignment__task__in=project_tasks,
                review_status="APPROVED"
            ).aggregate(
                average=Avg("progress_percentage")
            )["average"]

            project_rows.append({
                "project_id": project_item.id,
                "name": project_item.name,
                "project_code": project_item.project_code,
                "location": project_item.location,
                "status": project_item.status,
                "start_date": str(project_item.start_date),
                "expected_completion_date": str(
                    project_item.expected_completion_date
                ),
                "budget": report_money(project_item.budget),
                "assigned_employees": assigned_employees,
                "approved_progress_average": (
                    round(float(approved_progress), 2)
                    if approved_progress is not None else 0
                ),
                **task_stats,
                "sites": site_rows,
            })

        # ----------------------------------------------------
        # FINAL RESPONSE
        # ----------------------------------------------------

        return Response({
            "filters": {
                "date_from": str(date_from) if date_from else None,
                "date_to": str(date_to) if date_to else None,
                "company": company_id,
                "employee": employee_id,
                "project": project_id,
                "site": site_id,
            },
            "summary": {
                "successful_payments": payment_summary["payment_count"] or 0,
                "employees_paid": employees_paid,
                "total_amount_paid": report_money(total_paid),
                "total_payroll": report_money(payroll_total),
                "payroll_amount_paid": report_money(payroll_paid),
                "payroll_outstanding": report_money(
                    max(payroll_total - payroll_paid, Decimal("0.00"))
                ),
                "projects": len(project_rows),
                "sites": sum(len(item["sites"]) for item in project_rows),
            },
            "payments": payment_rows,
            "payroll_periods": payroll_rows,
            "projects": project_rows,
        })

