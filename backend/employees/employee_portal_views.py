
from decimal import Decimal

from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied

from employees.models import Employee, EmployeeSiteAssignment
from tasks.models import TaskAssignment
from payroll.models import PayrollRecord
from payments.models import EmployeePayment


class EmployeePortalDashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Identify the employee through the logged-in account.
        employee = (
            Employee.objects
            .select_related(
                "company",
                "job_category",
                "membership",
                "membership__user",
            )
            .filter(membership__user=request.user)
            .first()
        )

        if not employee:
            raise PermissionDenied(
                "This account is not linked to an employee profile."
            )

        # -------------------------------------------------
        # SITE ASSIGNMENTS
        # -------------------------------------------------
        assignments = (
            EmployeeSiteAssignment.objects
            .filter(employee=employee)
            .select_related("site", "site__project")
            .order_by("-assigned_at")
        )

        sites = []

        for assignment in assignments:
            sites.append({
                "assignment_id": assignment.id,
                "site_id": assignment.site_id,
                "site_name": assignment.site.name,
                "site_address": assignment.site.address,
                "project_name": assignment.site.project.name,
                "site_status": assignment.site.status,
                "assignment_status": (
                    "ACTIVE" if assignment.is_active else "INACTIVE"
                ),
                "assigned_from": assignment.assigned_from,
                "assigned_until": assignment.assigned_until,
            })

        active_sites = sum(
            1 for item in sites
            if item["assignment_status"] == "ACTIVE"
        )

        # -------------------------------------------------
        # TASK ASSIGNMENTS
        # -------------------------------------------------
        task_assignments = (
            TaskAssignment.objects
            .filter(employee=employee)
            .select_related(
                "task",
                "task__project",
                "task__site",
            )
            .prefetch_related("progress_updates")
            .order_by("-assigned_at")
        )

        tasks = []

        for assignment in task_assignments:
            task = assignment.task

            latest_progress = (
                assignment.progress_updates
                .order_by("-submitted_at")
                .first()
            )

            tasks.append({
                "assignment_id": assignment.id,
                "task_id": task.id,
                "title": task.title,
                "description": task.description,
                "project": task.project.name,
                "site": task.site.name if task.site else None,
                "priority": task.priority,
                "task_status": task.status,
                "assignment_status": (
                    "ACTIVE" if assignment.is_active else "INACTIVE"
                ),
                "start_date": task.start_date,
                "due_date": task.due_date,
                "notes": assignment.notes,
                "progress_percentage": (
                    latest_progress.progress_percentage
                    if latest_progress else 0
                ),
                "progress_description": (
                    latest_progress.work_description
                    if latest_progress else ""
                ),
                "progress_review_status": (
                    latest_progress.review_status
                    if latest_progress else None
                ),
            })

        # -------------------------------------------------
        # APPROVED PAYROLL
        # -------------------------------------------------
        payroll_records = list(
            PayrollRecord.objects
            .filter(
                employee=employee,
                status__in=[
                    "APPROVED",
                    "PARTIALLY_PAID",
                    "PAID",
                ],
            )
            .select_related("period")
            .order_by("-period__start_date")
        )

        # -------------------------------------------------
        # PAYMENT HISTORY
        # -------------------------------------------------
        payment_records = list(
            EmployeePayment.objects
            .filter(payroll_record__employee=employee)
            .select_related("payroll_record", "payroll_record__period")
            .order_by("-initiated_at")
        )

        successful_payments = [
            payment for payment in payment_records
            if payment.status == "SUCCESS"
        ]

        paid_by_payroll = {}

        for payment in successful_payments:
            record_id = payment.payroll_record_id

            paid_by_payroll[record_id] = (
                paid_by_payroll.get(record_id, Decimal("0.00"))
                + payment.amount
            )

        total_net_salary = sum(
            (record.net_pay for record in payroll_records),
            Decimal("0.00"),
        )

        total_paid = sum(
            (payment.amount for payment in successful_payments),
            Decimal("0.00"),
        )

        total_pending = Decimal("0.00")

        payroll_history = []

        for record in payroll_records:
            paid_for_record = paid_by_payroll.get(
                record.id,
                Decimal("0.00"),
            )

            outstanding = max(
                record.net_pay - paid_for_record,
                Decimal("0.00"),
            )

            total_pending += outstanding

            payroll_history.append({
                "id": record.id,
                "period": record.period.name,
                "period_start": record.period.start_date,
                "period_end": record.period.end_date,
                "payment_date": record.period.payment_date,
                "currency": record.currency,
                "gross_pay": record.gross_pay,
                "deductions": record.deductions_total,
                "net_pay": record.net_pay,
                "paid_amount": paid_for_record,
                "pending_amount": outstanding,
                "status": record.status,
            })

        payments = []

        for payment in payment_records:
            payments.append({
                "id": payment.id,
                "period": payment.payroll_record.period.name,
                "amount": payment.amount,
                "currency": payment.currency,
                "method": payment.payment_method,
                "status": payment.status,
                "reference": (
                    payment.provider_reference
                    or payment.internal_reference
                ),
                "initiated_at": payment.initiated_at,
                "completed_at": payment.completed_at,
            })

        # -------------------------------------------------
        # EMPLOYEE PROFILE AND SUMMARY
        # -------------------------------------------------
        return Response({
            "employee": {
                "id": employee.id,
                "employee_number": employee.employee_number,
                "full_name": employee.full_name,
                "phone": employee.phone,
                "email": employee.email,
                "company": employee.company.name,
                "job_category": employee.job_category.name,
                "date_joined": employee.date_joined,
                "employment_status": employee.employment_status,
                "login_status": (
                    "ACTIVE" if request.user.is_active else "INACTIVE"
                ),
            },

            "summary": {
                "active_sites": active_sites,
                "maximum_active_sites": 3,
                "total_tasks": len(tasks),
                "active_tasks": sum(
                    1 for task in tasks
                    if task["assignment_status"] == "ACTIVE"
                ),
                "total_net_salary": total_net_salary,
                "total_paid": total_paid,
                "total_pending": total_pending,
                "currency": (
                    payroll_records[0].currency
                    if payroll_records else "KES"
                ),
            },

            "sites": sites,
            "tasks": tasks,
            "payroll": payroll_history,
            "payments": payments,
        })
