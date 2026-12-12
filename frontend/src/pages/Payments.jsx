import { useCallback, useEffect, useState } from "react";
import api from "../api/axios";

import {
  FaMoneyBillWave,
  FaSync,
  FaMobileAlt,
  FaClock,
  FaCheckCircle,
  FaTimesCircle,
  FaExclamationTriangle,
} from "react-icons/fa";

const getList = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
};

const formatMoney = (amount, currency = "KES") => {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(Number(amount || 0));
};

const formatDate = (date) => {
  if (!date) return "Not completed";

  return new Date(date).toLocaleString("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const statusClass = (status) => {
  switch (status) {
    case "SUCCESS":
      return "bg-success";
    case "FAILED":
    case "REVERSED":
      return "bg-danger";
    case "PROCESSING":
    case "PENDING":
      return "bg-warning text-dark";
    default:
      return "bg-secondary";
  }
};

const statusLabel = (status) => {
  const labels = {
    SUCCESS: "Successful",
    FAILED: "Failed",
    REVERSED: "Reversed",
    PROCESSING: "Processing",
    PENDING: "Pending",
  };

  return labels[status] || status || "Unknown";
};

export default function Payments() {
  const [payrolls, setPayrolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [payingId, setPayingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadPayments = useCallback(async (showLoader = true) => {
    try {
      if (showLoader) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }

      setError("");

      const response = await api.get(
        "/payments/payroll-dashboard/"
      );

      setPayrolls(getList(response.data));
    } catch (err) {
      console.error("Failed to load payroll payments:", err);

      setError(
        err.response?.data?.detail ||
        err.response?.data?.error ||
        "Unable to load payroll payment information."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);


const handleMpesaPayment = async (payroll) => {
  let testPhone = "";

  if (import.meta.env.DEV) {
    testPhone = window.prompt(
      "Sandbox testing only: Enter the Daraja test recipient number. Leave blank to use the employee's registered number."
    );

    if (testPhone === null) return;
    testPhone = testPhone.trim();
  }

  const recipient = testPhone || payroll.employee_phone;

  const confirmed = window.confirm(
    `Initiate M-Pesa payment of ${formatMoney(
      payroll.available_to_pay,
      payroll.currency
    )} to ${payroll.employee_name} (${recipient})?`
  );

  if (!confirmed) return;

  try {
    setPayingId(payroll.payroll_record_id);
    setError("");
    setMessage("");

    const response = await api.post(
      `/payments/${payroll.payroll_record_id}/pay-mpesa/`,
      testPhone ? { test_phone: testPhone } : {}
    );

    setMessage(
      response.data?.message ||
      "M-Pesa payment request submitted. Awaiting Safaricom confirmation."
    );

    await loadPayments(false);
  } catch (err) {
    console.error("M-Pesa payment failed:", err);

    setError(
      err.response?.data?.error ||
      err.response?.data?.detail ||
      "Unable to initiate the M-Pesa payment."
    );

    await loadPayments(false);
  } finally {
    setPayingId(null);
  }
};


  const totalNetPay = payrolls.reduce(
    (total, item) => total + Number(item.net_pay || 0),
    0
  );

  const totalPaid = payrolls.reduce(
    (total, item) => total + Number(item.amount_paid || 0),
    0
  );

  const totalOutstanding = payrolls.reduce(
    (total, item) => total + Number(item.outstanding_balance || 0),
    0
  );

  const totalProcessing = payrolls.reduce(
    (total, item) => total + Number(item.amount_processing || 0),
    0
  );

  if (loading) {
    return (
      <div className="container-fluid py-4">
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
          <p className="mt-3 text-muted">
            Loading payroll payment information...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container-fluid py-4">
      {/* Page heading */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">
            <FaMoneyBillWave className="me-2 text-success" />
            Payroll Payments
          </h3>
          <p className="text-muted mb-0">
            Review employee payroll balances and pay using M-Pesa.
          </p>
        </div>

        <button
          className="btn btn-outline-primary"
          onClick={() => loadPayments(false)}
          disabled={refreshing}
        >
          <FaSync className={`me-2 ${refreshing ? "fa-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Notifications */}
      {error && (
        <div className="alert alert-danger alert-dismissible">
          <FaExclamationTriangle className="me-2" />
          {error}
          <button
            type="button"
            className="btn-close"
            onClick={() => setError("")}
          />
        </div>
      )}

      {message && (
        <div className="alert alert-success alert-dismissible">
          <FaCheckCircle className="me-2" />
          {message}
          <button
            type="button"
            className="btn-close"
            onClick={() => setMessage("")}
          />
        </div>
      )}

      {/* Summary cards */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Total Net Payroll</div>
              <h4 className="fw-bold mt-2 mb-0">
                {formatMoney(totalNetPay)}
              </h4>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Successfully Paid</div>
              <h4 className="fw-bold text-success mt-2 mb-0">
                {formatMoney(totalPaid)}
              </h4>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Awaiting Confirmation</div>
              <h4 className="fw-bold text-warning mt-2 mb-0">
                {formatMoney(totalProcessing)}
              </h4>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Outstanding Payroll</div>
              <h4 className="fw-bold text-danger mt-2 mb-0">
                {formatMoney(totalOutstanding)}
              </h4>
            </div>
          </div>
        </div>
      </div>

      {/* Payroll records */}
      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <div className="d-flex justify-content-between align-items-center">
            <h5 className="fw-bold mb-0">
              Employee Payment Records
            </h5>
            <span className="badge bg-primary">
              {payrolls.length} records
            </span>
          </div>
        </div>

        <div className="card-body">
          {payrolls.length === 0 ? (
            <div className="text-center py-5">
              <FaMoneyBillWave
                size={42}
                className="text-muted mb-3"
              />
              <h5>No outstanding payroll records</h5>
              <p className="text-muted mb-0">
                Approved payroll records will appear here when available.
              </p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Employee</th>
                    <th>Phone Number</th>
                    <th>Payroll Period</th>
                    <th>Net Pay</th>
                    <th>Paid</th>
                    <th>Processing</th>
                    <th>Outstanding</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {payrolls.map((payroll) => (
                    <tr key={payroll.payroll_record_id}>
                      <td>
                        <div className="fw-semibold">
                          {payroll.employee_name}
                        </div>
                        <small className="text-muted">
                          {payroll.employee_number}
                        </small>
                      </td>

                      <td>
                        <FaMobileAlt className="text-success me-2" />
                        {payroll.employee_phone || "No phone number"}
                      </td>

                      <td>{payroll.period_name}</td>

                      <td className="fw-semibold">
                        {formatMoney(
                          payroll.net_pay,
                          payroll.currency
                        )}
                      </td>

                      <td className="text-success fw-semibold">
                        {formatMoney(
                          payroll.amount_paid,
                          payroll.currency
                        )}
                      </td>

                      <td className="text-warning fw-semibold">
                        {formatMoney(
                          payroll.amount_processing,
                          payroll.currency
                        )}
                      </td>

                      <td className="text-danger fw-bold">
                        {formatMoney(
                          payroll.outstanding_balance,
                          payroll.currency
                        )}
                      </td>

                      <td>
                        <span className="badge bg-info text-dark">
                          {payroll.payroll_status}
                        </span>
                      </td>

                      <td>
                        <button
                          className="btn btn-success btn-sm text-nowrap"
                          disabled={
                            !payroll.can_pay ||
                            payingId === payroll.payroll_record_id
                          }
                          onClick={() => handleMpesaPayment(payroll)}
                        >
                          {payingId === payroll.payroll_record_id ? (
                            <>
                              <span className="spinner-border spinner-border-sm me-2" />
                              Submitting...
                            </>
                          ) : (
                            <>
                              <FaMoneyBillWave className="me-2" />
                              Pay with M-Pesa
                            </>
                          )}
                        </button>

                        {!payroll.can_pay && (
                          <div className="small text-muted mt-1">
                            {Number(payroll.outstanding_balance) <= 0
                              ? "Fully paid"
                              : "Payment awaiting confirmation"}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Payment history */}
      <div className="card border-0 shadow-sm mt-4">
        <div className="card-header bg-white py-3">
          <h5 className="fw-bold mb-0">Payment History</h5>
        </div>

        <div className="card-body">
          {payrolls.every(
            (payroll) => !payroll.payments?.length
          ) ? (
            <p className="text-muted text-center py-3 mb-0">
              No payment transactions have been recorded yet.
            </p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Employee</th>
                    <th>Amount</th>
                    <th>Phone</th>
                    <th>Reference</th>
                    <th>Initiated</th>
                    <th>Completed</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {payrolls.flatMap((payroll) =>
                    (payroll.payments || []).map((payment) => (
                      <tr key={payment.id}>
                        <td>{payroll.employee_name}</td>

                        <td className="fw-semibold">
                          {formatMoney(
                            payment.amount,
                            payroll.currency
                          )}
                        </td>

                        <td>{payment.phone || "-"}</td>

                        <td>
                          <small>{payment.reference}</small>
                        </td>

                        <td>{formatDate(payment.initiated_at)}</td>

                        <td>{formatDate(payment.completed_at)}</td>

                        <td>
                          <span
                            className={`badge ${statusClass(payment.status)}`}
                          >
                            {statusLabel(payment.status)}
                          </span>

                          {payment.failure_reason && (
                            <div
                              className="small text-danger mt-1"
                              title={payment.failure_reason}
                            >
                              {payment.failure_reason}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="alert alert-info mt-4">
        <FaClock className="me-2" />
        M-Pesa payouts remain pending until Safaricom sends the transaction
        result. Refresh this page to view the latest payment status.
      </div>
    </div>
  );
}