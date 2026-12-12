import re
import uuid
import json

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from rest_framework.permissions import AllowAny
from django.conf import settings
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from payments.services.mpesa import (
    submit_b2c_payment,
    MpesaError,
    MpesaRejectedError,
)
from decimal import Decimal

from django.db import transaction
from django.db.models import Sum, Q
from django.shortcuts import get_object_or_404

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied, ValidationError

from companies.models import CompanyMember
from payroll.models import PayrollRecord

from .models import EmployeePayment, PaymentTransactionEvent
from .serializers import (
    EmployeePaymentSerializer,
    PaymentTransactionEventSerializer,
)


MANAGEMENT_ROLES = ["OWNER", "EMPLOYER", "MANAGER"]


def get_membership(user, company):
    return CompanyMember.objects.filter(
        user=user,
        company=company
    ).first()


def get_user_company_ids(user):
    return CompanyMember.objects.filter(
        user=user
    ).values_list("company_id", flat=True)


class EmployeePaymentListCreateView(generics.ListCreateAPIView):
    serializer_class = EmployeePaymentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        company_ids = get_user_company_ids(self.request.user)

        queryset = EmployeePayment.objects.filter(
            payroll_record__period__company_id__in=company_ids
        ).select_related(
            "payroll_record",
            "payroll_record__employee",
            "payroll_record__period",
            "initiated_by",
            "initiated_by__user",
        ).order_by("-initiated_at")

        manager_company_ids = CompanyMember.objects.filter(
            user=self.request.user,
            role__in=MANAGEMENT_ROLES
        ).values_list("company_id", flat=True)

        queryset = queryset.filter(
            Q(payroll_record__period__company_id__in=manager_company_ids)
            | Q(payroll_record__employee__membership__user=self.request.user)
        ).distinct()

        return queryset

    def perform_create(self, serializer):
        payroll_record_id = self.request.data.get("payroll_record")

        if not payroll_record_id:
            raise ValidationError({
                "payroll_record": "This field is required."
            })

        with transaction.atomic():
            payroll_record = get_object_or_404(
                PayrollRecord.objects.select_for_update().select_related(
                    "period",
                    "employee",
                ),
                pk=payroll_record_id
            )

            company = payroll_record.period.company
            membership = get_membership(self.request.user, company)

            if not membership:
                raise PermissionDenied(
                    "You are not a member of this company."
                )

            if membership.role not in MANAGEMENT_ROLES:
                raise PermissionDenied(
                    "Only company management can initiate payments."
                )

            if payroll_record.status not in ["APPROVED", "PARTIALLY_PAID"]:
                raise ValidationError(
                    "The payroll record must be approved before payment."
                )

            committed_payments = EmployeePayment.objects.filter(
                payroll_record=payroll_record,
                status__in=["PENDING", "PROCESSING", "SUCCESS"]
            ).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")

            outstanding = payroll_record.net_pay - committed_payments

            if outstanding <= 0:
                raise ValidationError(
                    "There is no outstanding amount for this payroll record."
                )

            if serializer.validated_data["amount"] > outstanding:
                raise ValidationError({
                    "amount": (
                        f"Payment exceeds the outstanding amount "
                        f"of {outstanding} {payroll_record.currency}."
                    )
                })

            serializer.save(
                initiated_by=membership,
                payroll_record=payroll_record,
                currency=payroll_record.currency,
                status="PENDING",
            )


class EmployeePaymentDetailView(generics.RetrieveAPIView):
    serializer_class = EmployeePaymentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        company_ids = get_user_company_ids(self.request.user)

        queryset = EmployeePayment.objects.filter(
            payroll_record__period__company_id__in=company_ids
        ).select_related(
            "payroll_record",
            "payroll_record__employee",
            "payroll_record__period",
            "initiated_by",
            "initiated_by__user",
        )

        manager_company_ids = CompanyMember.objects.filter(
            user=self.request.user,
            role__in=MANAGEMENT_ROLES
        ).values_list("company_id", flat=True)

        queryset = queryset.filter(
            Q(payroll_record__period__company_id__in=manager_company_ids)
            | Q(payroll_record__employee__membership__user=self.request.user)
        ).distinct()

        return queryset


class PaymentTransactionEventListView(generics.ListAPIView):
    serializer_class = PaymentTransactionEventSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        company_ids = get_user_company_ids(self.request.user)

        queryset = PaymentTransactionEvent.objects.filter(
            payment__payroll_record__period__company_id__in=company_ids
        ).select_related(
            "payment",
            "payment__payroll_record",
            "payment__payroll_record__period",
        ).order_by("-received_at")

        payment_id = self.request.query_params.get("payment")

        if payment_id:
            queryset = queryset.filter(payment_id=payment_id)

        manager_company_ids = CompanyMember.objects.filter(
            user=self.request.user,
            role__in=MANAGEMENT_ROLES
        ).values_list("company_id", flat=True)

        queryset = queryset.filter(
            payment__payroll_record__period__company_id__in=manager_company_ids
        ).distinct()

        return queryset
class PayrollPaymentDashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Only company management can access the payment dashboard.
        memberships = CompanyMember.objects.filter(
            user=request.user,
            role__in=MANAGEMENT_ROLES,
        )

        company_ids = list(
            memberships.values_list("company_id", flat=True)
        )

        if not company_ids:
            return Response([])

        payroll_records = (
            PayrollRecord.objects
            .filter(
                period__company_id__in=company_ids,
                status__in=["APPROVED", "PARTIALLY_PAID"],
            )
            .select_related(
                "employee",
                "period",
                "period__company",
            )
            .order_by("-created_at")
        )

        results = []

        for record in payroll_records:
            payment_totals = record.payments.aggregate(
                amount_paid=Sum(
                    "amount",
                    filter=Q(status="SUCCESS"),
                ),
                amount_processing=Sum(
                    "amount",
                    filter=Q(status__in=["PENDING", "PROCESSING"]),
                ),
            )

            amount_paid = (
                payment_totals["amount_paid"] or Decimal("0.00")
            )

            amount_processing = (
                payment_totals["amount_processing"] or Decimal("0.00")
            )

            net_pay = record.net_pay or Decimal("0.00")

            outstanding_balance = max(
                net_pay - amount_paid,
                Decimal("0.00"),
            )

            available_to_pay = max(
                outstanding_balance - amount_processing,
                Decimal("0.00"),
            )

            recent_payments = record.payments.order_by(
                "-initiated_at"
            )[:10]

            results.append({
                "payroll_record_id": record.id,
                "employee_id": record.employee_id,
                "employee_name": record.employee.full_name,
                "employee_number": record.employee.employee_number,
                "employee_phone": record.employee.phone,
                "period_name": record.period.name,
                "company_name": record.period.company.name,
                "net_pay": str(net_pay),
                "amount_paid": str(amount_paid),
                "amount_processing": str(amount_processing),
                "outstanding_balance": str(outstanding_balance),
                "available_to_pay": str(available_to_pay),
                "currency": record.currency,
                "payroll_status": record.status,
                "can_pay": (
                    available_to_pay > 0
                    and amount_processing == 0
                ),
                "payments": [
                    {
                        "id": payment.id,
                        "amount": str(payment.amount),
                        "phone": payment.recipient_phone,
                        "method": payment.payment_method,
                        "status": payment.status,
                        "reference": payment.internal_reference,
                        "initiated_at": payment.initiated_at,
                        "completed_at": payment.completed_at,
                        "failure_reason": payment.failure_reason,
                    }
                    for payment in recent_payments
                ],
            })

        return Response(results)
class InitiateMpesaPayoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, payroll_record_id):
        # Find the manager's membership in the payroll's company.
        membership = CompanyMember.objects.filter(
            user=request.user,
            role__in=MANAGEMENT_ROLES,
            company__payroll_periods__payroll_records__id=payroll_record_id,
        ).select_related("company").first()

        if not membership:
            return Response(
                {"error": "You are not authorized to pay this payroll record."},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Lock the payroll record while reserving its outstanding balance.
        with transaction.atomic():
            try:
                payroll = (
                    PayrollRecord.objects
                    .select_for_update()
                    .select_related("employee", "period")
                    .get(
                        pk=payroll_record_id,
                        period__company=membership.company,
                    )
                )
            except PayrollRecord.DoesNotExist:
                return Response(
                    {"error": "Payroll record not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if payroll.status not in ["APPROVED", "PARTIALLY_PAID"]:
                return Response(
                    {"error": "Only approved payroll records can be paid."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Prevent a second payout while an earlier one is unresolved.
            active_payment = payroll.payments.filter(
                status__in=["PENDING", "PROCESSING"]
            ).exists()

            if active_payment:
                return Response(
                    {
                        "error": (
                            "A payment is already awaiting confirmation "
                            "for this payroll record."
                        )
                    },
                    status=status.HTTP_409_CONFLICT,
                )

            paid_total = payroll.payments.filter(
                status="SUCCESS"
            ).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")

            outstanding = (payroll.net_pay or Decimal("0.00")) - paid_total

            if outstanding <= 0:
                return Response(
                    {"error": "This payroll record has no outstanding balance."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Daraja B2C accepts whole-shilling amounts.
            if outstanding != outstanding.to_integral_value():
                return Response(
                    {
                        "error": (
                            "The outstanding amount contains cents. "
                            "B2C requires a whole-shilling amount. "
                            "Please correct the payroll amount first."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Normalize common Kenyan mobile number formats.

            # Select recipient phone number.
            # Sandbox may use a test recipient supplied in the request.
            test_phone = request.data.get("test_phone")

            if test_phone:
                if settings.MPESA_ENV != "sandbox":
                    return Response(
                        {"error": "Test recipient override is only allowed in sandbox."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                raw_phone = str(test_phone).strip()
            else:
                raw_phone = (payroll.employee.phone or "").strip()

            # Normalize common Kenyan mobile number formats.
            digits = re.sub(r"[\s\-()+]", "", raw_phone)

            if digits.startswith("0") and len(digits) == 10:
                phone = "254" + digits[1:]
            elif digits.startswith("254") and len(digits) == 12:
                phone = digits
            else:
                return Response(
                    {
                        "error": (
                            "The recipient phone number is invalid. "
                            "Use a Kenyan mobile number such as 0712345678 "
                            "or 254712345678."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not re.fullmatch(r"254[17]\d{8}", phone):
                return Response(
                    {"error": "The recipient phone number is not a valid Kenyan mobile number."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Use a short unique reference for Daraja.
            # The B2C OriginatorConversationID has a length restriction.
            originator_id = "SM" + uuid.uuid4().hex[:16].upper()

            payment = EmployeePayment.objects.create(
                payroll_record=payroll,
                payment_method="MPESA",
                amount=outstanding,
                currency=payroll.currency,
                recipient_phone=phone,
                status="PROCESSING",
                initiated_by=membership,
                originator_conversation_id=originator_id,
                notes=f"Payroll payout for {payroll.period.name}",
            )

            PaymentTransactionEvent.objects.create(
                payment=payment,
                event_type="REQUEST",
                result_description="M-Pesa B2C payout submitted for processing.",
                payload={
                    "originator_conversation_id": originator_id,
                    "amount": str(outstanding),
                    "phone": phone,
                    "payroll_record_id": payroll.id,
                },
            )

        # Submit to Safaricom after the database transaction has committed.
        try:
            daraja_response = submit_b2c_payment(
                phone=phone,
                amount=int(outstanding),
                originator_conversation_id=originator_id,
                remarks=f"Payroll {payroll.period.name}",
            )

            payment.conversation_id = daraja_response.get(
                "ConversationID", ""
            )
            payment.originator_conversation_id = daraja_response.get(
                "OriginatorConversationID", originator_id
            )
            payment.failure_reason = ""

            payment.save(
                update_fields=[
                    "conversation_id",
                    "originator_conversation_id",
                    "failure_reason",
                ]
            )

            PaymentTransactionEvent.objects.create(
                payment=payment,
                event_type="REQUEST",
                provider_event_id=payment.conversation_id,
                result_description=daraja_response.get(
                    "ResponseDescription",
                    "Daraja accepted the request for processing.",
                ),
                payload=daraja_response,
                is_processed=True,
                processed_at=timezone.now(),
            )

            return Response(
                {
                    "message": (
                        "M-Pesa has accepted the payout request. "
                        "Awaiting the transaction result."
                    ),
                    "payment_id": payment.id,
                    "amount": str(payment.amount),
                    "phone": payment.recipient_phone,
                    "status": payment.status,
                    "reference": payment.internal_reference,
                    "conversation_id": payment.conversation_id,
                },
                status=status.HTTP_202_ACCEPTED,
            )

        except MpesaRejectedError as exc:

            # Safaricom explicitly rejected the request.
            with transaction.atomic():
                locked_payment = EmployeePayment.objects.select_for_update().get(
                    pk=payment.pk
                )

                if locked_payment.status == "PROCESSING":
                    locked_payment.status = "FAILED"
                    locked_payment.failure_reason = str(exc)
                    locked_payment.completed_at = timezone.now()

                    locked_payment.save(
                        update_fields=[
                            "status",
                            "failure_reason",
                            "completed_at",
                        ]
                    )

                    # Recalculate payroll status using successful payments.
                    payroll_record = locked_payment.payroll_record

                    paid_total = payroll_record.payments.filter(
                        status="SUCCESS"
                    ).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")

                    if paid_total >= payroll_record.net_pay:
                        payroll_record.status = "PAID"
                    elif paid_total > 0:
                        payroll_record.status = "PARTIALLY_PAID"
                    else:
                        payroll_record.status = "APPROVED"

                    payroll_record.save(update_fields=["status"])

                PaymentTransactionEvent.objects.create(
                    payment=locked_payment,
                    event_type="REQUEST",
                    result_code="REJECTED",
                    result_description=str(exc),
                    payload={"submission_outcome": "explicitly_rejected"},
                    is_processed=True,
                    processed_at=timezone.now(),
                )

            return Response(
                {
                    "error": "Safaricom rejected the M-Pesa payout request.",
                    "reason": str(exc),
                    "payment_id": payment.id,
                    "status": "FAILED",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        except MpesaError as exc:

            # The outcome is uncertain.
            # Never automatically retry a request that may have reached Safaricom.
            with transaction.atomic():
                locked_payment = EmployeePayment.objects.select_for_update().get(
                    pk=payment.pk
                )

                if locked_payment.status == "PROCESSING":
                    locked_payment.failure_reason = (
                        "Submission outcome requires reconciliation: "
                        + str(exc)
                    )
                    locked_payment.save(
                        update_fields=["failure_reason"]
                    )

                PaymentTransactionEvent.objects.create(
                    payment=locked_payment,
                    event_type="REQUEST",
                    result_description=str(exc),
                    payload={"submission_outcome": "uncertain"},
                    is_processed=True,
                    processed_at=timezone.now(),
                )

            return Response(
                {
                    "error": (
                        "The request could not be confirmed. "
                        "The payment has been held for reconciliation. "
                        "Do not retry until its status has been checked."
                    ),
                    "payment_id": payment.id,
                    "status": locked_payment.status,
                },
                status=status.HTTP_202_ACCEPTED,
            )
@method_decorator(csrf_exempt, name="dispatch")
class MpesaResultCallbackView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        try:
            body = request.data
            result = body.get("Result", {})

            if not isinstance(result, dict):
                return JsonResponse({"Result": "Invalid callback"}, status=400)

            originator_id = result.get("OriginatorConversationID")

            if not originator_id:
                return JsonResponse(
                    {"Result": "Missing transaction reference"},
                    status=400,
                )

            with transaction.atomic():
                try:
                    payment = (
                        EmployeePayment.objects
                        .select_for_update()
                        .select_related("payroll_record")
                        .get(originator_conversation_id=originator_id)
                    )
                except EmployeePayment.DoesNotExist:
                    # Acknowledge the callback but do not modify an unknown payment.
                    return JsonResponse({"Result": "Unknown payment"}, status=200)

                result_code = str(result.get("ResultCode", ""))
                result_description = result.get(
                    "ResultDesc",
                    "No result description supplied.",
                )

                # Store the callback for audit purposes.
                PaymentTransactionEvent.objects.create(
                    payment=payment,
                    event_type="CALLBACK",
                    provider_event_id=str(
                        result.get("ConversationID", "")
                    ),
                    result_code=result_code,
                    result_description=result_description,
                    payload=body,
                    is_processed=True,
                    processed_at=timezone.now(),
                )

                # Do not apply a duplicate or late callback to a completed payment.
                if payment.status in ["SUCCESS", "FAILED", "REVERSED"]:
                    return JsonResponse({"Result": "Already processed"})

                if result_code == "0":
                    payment.status = "SUCCESS"
                    payment.failure_reason = ""

                    transaction_id = result.get("TransactionID")

                    if transaction_id:
                        payment.provider_reference = transaction_id

                    payment.completed_at = timezone.now()

                else:
                    payment.status = "FAILED"
                    payment.failure_reason = result_description
                    payment.completed_at = timezone.now()

                payment.save(
                    update_fields=[
                        "status",
                        "provider_reference",
                        "failure_reason",
                        "completed_at",
                    ]
                )

                # Recalculate the payroll's successfully paid amount.
                payroll = payment.payroll_record

                total_paid = payroll.payments.filter(
                    status="SUCCESS"
                ).aggregate(total=Sum("amount"))["total"] or Decimal("0.00")

                if total_paid >= payroll.net_pay:
                    payroll.status = "PAID"
                elif total_paid > 0:
                    payroll.status = "PARTIALLY_PAID"
                else:
                    payroll.status = "APPROVED"

                payroll.save(update_fields=["status"])

            return JsonResponse({"Result": "Accepted"}, status=200)

        except Exception:
            # Do not expose internal errors or credentials to the callback sender.
            return JsonResponse(
                {"Result": "Callback processing error"},
                status=500,
            )
@method_decorator(csrf_exempt, name="dispatch")
class MpesaTimeoutCallbackView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        try:
            body = request.data

            originator_id = (
                body.get("OriginatorConversationID")
                or body.get("Result", {}).get("OriginatorConversationID")
            )

            if not originator_id:
                return JsonResponse(
                    {"Result": "Missing transaction reference"},
                    status=400,
                )

            with transaction.atomic():
                try:
                    payment = (
                        EmployeePayment.objects
                        .select_for_update()
                        .get(originator_conversation_id=originator_id)
                    )
                except EmployeePayment.DoesNotExist:
                    return JsonResponse(
                        {"Result": "Unknown payment"},
                        status=200,
                    )

                PaymentTransactionEvent.objects.create(
                    payment=payment,
                    event_type="QUERY",
                    result_description=(
                        "Daraja reported a queue timeout. "
                        "Payment outcome requires reconciliation."
                    ),
                    payload=body,
                    is_processed=True,
                    processed_at=timezone.now(),
                )

                # Keep the payment PROCESSING.
                # A timeout is not proof that the employee was not paid.
                if payment.status == "PENDING":
                    payment.status = "PROCESSING"
                    payment.save(update_fields=["status"])

            return JsonResponse({"Result": "Timeout recorded"}, status=200)

        except Exception:
            return JsonResponse(
                {"Result": "Timeout callback processing error"},
                status=500,
            )
