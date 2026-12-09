from calendar import monthrange
from decimal import Decimal, ROUND_HALF_UP

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import PayrollRecord


ZERO = Decimal("0.00")
CENT = Decimal("0.01")


def money(value):
    return Decimal(value).quantize(CENT, rounding=ROUND_HALF_UP)


def monthly_prorated_pay(amount, start_date, end_date):
    """
    Prorates a monthly rate across the actual calendar days
    covered by the payroll period.
    """
    total = ZERO
    current = start_date

    while current <= end_date:
        days_in_month = monthrange(current.year, current.month)[1]

        month_end = current.replace(day=days_in_month)
        segment_end = min(month_end, end_date)

        covered_days = (segment_end - current).days + 1

        total += (
            amount * Decimal(covered_days) / Decimal(days_in_month)
        )

        current = segment_end.replace(day=1)

        if segment_end == end_date:
            break

        if current.month == 12:
            current = current.replace(
                year=current.year + 1,
                month=1
            )
        else:
            current = current.replace(month=current.month + 1)

    return money(total)


@transaction.atomic
def calculate_payroll_record(record_id):
    record = (
        PayrollRecord.objects
        .select_for_update()
        .select_related("period", "pay_rate", "employee")
        .get(pk=record_id)
    )

    if record.status in ["APPROVED", "PARTIALLY_PAID", "PAID", "CANCELLED"]:
        raise ValidationError(
            "This payroll record cannot be calculated because it is finalized."
        )

    period = record.period
    rate_type = record.rate_type_snapshot
    rate = record.rate_amount_snapshot
    overtime_multiplier = record.overtime_multiplier_snapshot

    if period.status not in ["OPEN", "PROCESSING"]:
        raise ValidationError(
            "Payroll can only be calculated while the period is open or processing."
        )

    if rate_type == "HOURLY":
        basic_pay = record.regular_hours * rate

        overtime_pay = (
            record.overtime_hours * rate * overtime_multiplier
        )

    elif rate_type == "DAILY":
        if record.overtime_hours > 0:
            raise ValidationError(
                "Overtime hours are currently supported only for hourly employees."
            )

        basic_pay = record.days_worked * rate
        overtime_pay = ZERO

    elif rate_type == "WEEKLY":
        if record.overtime_hours > 0:
            raise ValidationError(
                "Overtime hours are currently supported only for hourly employees."
            )

        period_days = (
            period.end_date - period.start_date
        ).days + 1

        basic_pay = (
            rate * Decimal(period_days) / Decimal("7")
        )
        overtime_pay = ZERO

    elif rate_type == "MONTHLY":
        if record.overtime_hours > 0:
            raise ValidationError(
                "Overtime hours are currently supported only for hourly employees."
            )

        basic_pay = monthly_prorated_pay(
            rate,
            period.start_date,
            period.end_date
        )
        overtime_pay = ZERO

    elif rate_type == "TASK":
        if record.overtime_hours > 0:
            raise ValidationError(
                "Overtime hours are currently supported only for hourly employees."
            )

        basic_pay = Decimal(record.tasks_completed) * rate
        overtime_pay = ZERO

    else:
        raise ValidationError("Unsupported pay rate type.")

    components = record.components.all()

    allowances = sum(
        (
            component.amount
            for component in components
            if component.component_type == "ALLOWANCE"
        ),
        ZERO
    )

    bonuses = sum(
        (
            component.amount
            for component in components
            if component.component_type == "BONUS"
        ),
        ZERO
    )

    deductions = sum(
        (
            component.amount
            for component in components
            if component.component_type == "DEDUCTION"
        ),
        ZERO
    )

    basic_pay = money(basic_pay)
    overtime_pay = money(overtime_pay)
    allowances = money(allowances)
    bonuses = money(bonuses)
    deductions = money(deductions)

    gross_pay = money(
        basic_pay + overtime_pay + allowances + bonuses
    )

    net_pay = money(gross_pay - deductions)

    if net_pay < ZERO:
        raise ValidationError(
            "Total deductions cannot exceed gross pay."
        )

    record.basic_pay = basic_pay
    record.overtime_pay = overtime_pay
    record.allowances_total = allowances
    record.bonuses_total = bonuses
    record.gross_pay = gross_pay
    record.deductions_total = deductions
    record.net_pay = net_pay
    record.status = "CALCULATED"
    record.calculated_at = timezone.now()

    record.save(update_fields=[
        "basic_pay",
        "overtime_pay",
        "allowances_total",
        "bonuses_total",
        "gross_pay",
        "deductions_total",
        "net_pay",
        "status",
        "calculated_at",
        "updated_at",
    ])

    return record


@transaction.atomic
def refresh_calculated_totals(record_id):
    """
    Refreshes components and totals without changing a draft
    record into a calculated record.
    """
    record = (
        PayrollRecord.objects
        .select_for_update()
        .get(pk=record_id)
    )

    if record.status != "CALCULATED":
        return record

    return calculate_payroll_record(record.id)