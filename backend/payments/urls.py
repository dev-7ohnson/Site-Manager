
from django.urls import path

from .views import (
    EmployeePaymentListCreateView,
    EmployeePaymentDetailView,
    PaymentTransactionEventListView,
    PayrollPaymentDashboardView,
    InitiateMpesaPayoutView,
    MpesaResultCallbackView,
    MpesaTimeoutCallbackView,
)

urlpatterns = [
    path("", EmployeePaymentListCreateView.as_view(), name="payment-list"),
    path("<int:pk>/", EmployeePaymentDetailView.as_view(), name="payment-detail"),
    path("events/", PaymentTransactionEventListView.as_view(), name="payment-events"),
    path(
    "payroll-dashboard/",
    PayrollPaymentDashboardView.as_view(),
    name="payroll-payment-dashboard",
),
    path(
    "<int:payroll_record_id>/pay-mpesa/",
    InitiateMpesaPayoutView.as_view(),
    name="initiate-mpesa-payout",
),
    path(
    "mpesa/result/",
    MpesaResultCallbackView.as_view(),
    name="mpesa-result-callback",
),
    path(
    "mpesa/timeout/",
    MpesaTimeoutCallbackView.as_view(),
    name="mpesa-timeout-callback",
),
]
