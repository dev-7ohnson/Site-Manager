
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaChartLine,
  FaMoneyBillWave,
  FaUsers,
  FaBuilding,
  FaHardHat,
  FaFileInvoiceDollar,
  FaFilter,
  FaSync,
  FaExclamationTriangle,
  FaDownload,
} from "react-icons/fa";
import api from "../api/axios";

const initialFilters = {
  date_from: "",
  date_to: "",
  company: "",
  employee: "",
  project: "",
  site: "",
};

const extractRows = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

const money = (amount, currency = "KES") =>
  new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: currency || "KES",
    minimumFractionDigits: 2,
  }).format(Number(amount || 0));

const number = (value) =>
  new Intl.NumberFormat("en-KE").format(Number(value || 0));

const dateLabel = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const StatCard = ({ title, value, subtitle, icon, color }) => (
  <div className="col-12 col-sm-6 col-xl-3">
    <div className="card border-0 shadow-sm h-100">
      <div className="card-body d-flex align-items-center justify-content-between">
        <div>
          <div className="text-muted small mb-2">{title}</div>
          <h4 className="fw-bold mb-1">{value}</h4>
          <small className="text-muted">{subtitle}</small>
        </div>
        <div
          className={`rounded-circle bg-${color} bg-opacity-10 text-${color} p-3`}
          style={{ fontSize: 22 }}
        >
          {icon}
        </div>
      </div>
    </div>
  </div>
);

const SectionTitle = ({ title, subtitle, icon }) => (
  <div className="d-flex align-items-center mb-3">
    <div className="text-primary me-2">{icon}</div>
    <div>
      <h5 className="fw-bold mb-0">{title}</h5>
      {subtitle && <small className="text-muted">{subtitle}</small>}
    </div>
  </div>
);

const EmptyRow = ({ columns, message = "No records found." }) => (
  <tr>
    <td colSpan={columns} className="text-center text-muted py-4">
      {message}
    </td>
  </tr>
);

export default function Reports() {
  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReport = useCallback(async (activeFilters) => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      Object.entries(activeFilters).forEach(([key, value]) => {
        if (value !== "" && value !== null && value !== undefined) {
          params.append(key, value);
        }
      });

      const response = await api.get(
        `/reports/dashboard/?${params.toString()}`
      );

      setReport(response.data);
    } catch (err) {
      setReport(null);
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          "Unable to load reports. Please check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport(appliedFilters);
  }, [loadReport, appliedFilters]);

  const updateFilter = (event) => {
    const { name, value } = event.target;
    setFilters((current) => ({ ...current, [name]: value }));
  };

  const applyFilters = (event) => {
    event.preventDefault();
    setAppliedFilters({ ...filters });
  };

  const clearFilters = () => {
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
  };

  const summary = report?.summary || {};
  const payments = extractRows(report?.payments);
  const payrollPeriods = extractRows(report?.payroll_periods);
  const projects = extractRows(report?.projects);

  const payrollEmployeeCount = useMemo(
    () =>
      payrollPeriods.reduce(
        (total, period) =>
          total + extractRows(period.employees || period.records).length,
        0
      ),
    [payrollPeriods]
  );

  const exportPaymentsCsv = () => {
    if (!payments.length) return;

    const columns = [
      "Employee",
      "Employee Number",
      "Phone",
      "Amount",
      "Currency",
      "Payment Method",
      "Payment Date",
      "Payroll Period",
      "Reference",
      "Status",
    ];

    const rows = payments.map((item) => [
      item.employee_name,
      item.employee_number,
      item.phone,
      item.amount,
      item.currency,
      item.payment_method,
      item.payment_date,
      item.payroll_period,
      item.reference,
      item.status,
    ]);

    const csv = [columns, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "site-manager-payments-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container-fluid py-3">
      {/* Page heading */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Management Reports</h3>
          <p className="text-muted mb-0">
            Monitor payroll, payments, projects and construction sites.
          </p>
        </div>

        <button
          className="btn btn-outline-primary"
          onClick={() => loadReport(appliedFilters)}
          disabled={loading}
        >
          <FaSync className={`me-2 ${loading ? "fa-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body">
          <div className="d-flex align-items-center mb-3">
            <FaFilter className="text-primary me-2" />
            <h6 className="fw-bold mb-0">Report Filters</h6>
          </div>

          <form onSubmit={applyFilters}>
            <div className="row g-3">
              <div className="col-12 col-md-6 col-xl-3">
                <label className="form-label small fw-semibold">
                  Start date
                </label>
                <input
                  type="date"
                  className="form-control"
                  name="date_from"
                  value={filters.date_from}
                  onChange={updateFilter}
                />
              </div>

              <div className="col-12 col-md-6 col-xl-3">
                <label className="form-label small fw-semibold">
                  End date
                </label>
                <input
                  type="date"
                  className="form-control"
                  name="date_to"
                  value={filters.date_to}
                  onChange={updateFilter}
                />
              </div>

              {[
                ["company", "Company ID"],
                ["employee", "Employee ID"],
                ["project", "Project ID"],
                ["site", "Site ID"],
              ].map(([name, label]) => (
                <div className="col-6 col-xl-3" key={name}>
                  <label className="form-label small fw-semibold">
                    {label}
                  </label>
                  <input
                    type="number"
                    min="1"
                    className="form-control"
                    name={name}
                    value={filters[name]}
                    onChange={updateFilter}
                    placeholder={`Enter ${label.toLowerCase()}`}
                  />
                </div>
              ))}
            </div>

            <div className="d-flex flex-wrap gap-2 mt-3">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={loading}
              >
                <FaFilter className="me-2" />
                Apply filters
              </button>

              <button
                type="button"
                className="btn btn-light border"
                onClick={clearFilters}
                disabled={loading}
              >
                Clear filters
              </button>
            </div>
          </form>
        </div>
      </div>

      {error && (
        <div className="alert alert-danger d-flex align-items-center">
          <FaExclamationTriangle className="me-2" />
          <div>{error}</div>
        </div>
      )}

      {loading && !report && (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
          <p className="text-muted mt-3">Loading management reports...</p>
        </div>
      )}

      {report && (
        <>
          {/* Summary cards */}
          <div className="row g-3 mb-4">
            <StatCard
              title="Total Amount Paid"
              value={money(summary.total_amount_paid)}
              subtitle={`${number(summary.successful_payments)} successful payments`}
              icon={<FaMoneyBillWave />}
              color="success"
            />

            <StatCard
              title="Payroll Total"
              value={money(summary.total_payroll)}
              subtitle="Total payroll value"
              icon={<FaFileInvoiceDollar />}
              color="primary"
            />

            <StatCard
              title="Payroll Outstanding"
              value={money(summary.payroll_outstanding)}
              subtitle={`Paid: ${money(summary.payroll_amount_paid)}`}
              icon={<FaUsers />}
              color="warning"
            />

            <StatCard
              title="Projects & Sites"
              value={`${number(summary.projects)} / ${number(summary.sites)}`}
              subtitle="Projects / construction sites"
              icon={<FaBuilding />}
              color="info"
            />
          </div>

          {/* Payment report */}
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-body">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <SectionTitle
                  title="Payments Report"
                  subtitle={`${number(payments.length)} payment records`}
                  icon={<FaMoneyBillWave />}
                />

                <button
                  className="btn btn-sm btn-outline-success"
                  onClick={exportPaymentsCsv}
                  disabled={!payments.length}
                >
                  <FaDownload className="me-2" />
                  Export payments CSV
                </button>
              </div>

              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>Employee</th>
                      <th>Phone</th>
                      <th>Payroll Period</th>
                      <th>Amount</th>
                      <th>Method</th>
                      <th>Payment Date</th>
                      <th>Reference</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.length ? (
                      payments.map((payment, index) => (
                        <tr key={payment.id || payment.reference || index}>
                          <td>
                            <div className="fw-semibold">
                              {payment.employee_name || "—"}
                            </div>
                            <small className="text-muted">
                              {payment.employee_number || ""}
                            </small>
                          </td>
                          <td>{payment.phone || "—"}</td>
                          <td>{payment.payroll_period || "—"}</td>
                          <td className="fw-semibold">
                            {money(payment.amount, payment.currency)}
                          </td>
                          <td>{payment.payment_method || "—"}</td>
                          <td>{dateLabel(payment.payment_date)}</td>
                          <td>
                            <small>{payment.reference || "—"}</small>
                          </td>
                          <td>
                            <span className="badge bg-success-subtle text-success">
                              {payment.status || "SUCCESS"}
                            </span>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <EmptyRow columns={8} message="No successful payments found for these filters." />
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Payroll report */}
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-body">
              <SectionTitle
                title="Payroll Report"
                subtitle={`${number(payrollEmployeeCount)} employee payroll records`}
                icon={<FaFileInvoiceDollar />}
              />

              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>Payroll Period</th>
                      <th>Employee</th>
                      <th>Net Pay</th>
                      <th>Amount Paid</th>
                      <th>Outstanding</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payrollPeriods.length ? (
                      payrollPeriods.flatMap((period, periodIndex) => {
                        const employees = extractRows(
                          period.employees || period.records
                        );

                        if (!employees.length) {
                          return [
                            <tr key={`period-${period.id || periodIndex}`}>
                              <td>
                                <div className="fw-semibold">
                                  {period.name || period.period_name || "Payroll period"}
                                </div>
                                <small className="text-muted">
                                  {dateLabel(period.start_date)} – {dateLabel(period.end_date)}
                                </small>
                              </td>
                              <td colSpan={5} className="text-muted">
                                No employee records in this period.
                              </td>
                            </tr>,
                          ];
                        }

                        return employees.map((record, recordIndex) => (
                          <tr key={record.id || `${periodIndex}-${recordIndex}`}>
                            <td>
                              <div className="fw-semibold">
                                {period.name || period.period_name || "—"}
                              </div>
                              <small className="text-muted">
                                {dateLabel(period.start_date)} – {dateLabel(period.end_date)}
                              </small>
                            </td>
                            <td>{record.employee_name || record.employee || "—"}</td>
                            <td>{money(record.net_pay, record.currency)}</td>
                            <td className="text-success">
                              {money(record.amount_paid, record.currency)}
                            </td>
                            <td className="text-danger">
                              {money(record.outstanding, record.currency)}
                            </td>
                            <td>
                              <span className="badge bg-light text-dark">
                                {record.status || "—"}
                              </span>
                            </td>
                          </tr>
                        ));
                      })
                    ) : (
                      <EmptyRow columns={6} message="No payroll records found for these filters." />
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Projects and sites */}
          <div className="card border-0 shadow-sm mb-4">
            <div className="card-body">
              <SectionTitle
                title="Projects & Construction Sites"
                subtitle="Project activity, task progress and workforce"
                icon={<FaHardHat />}
              />

              {projects.length ? (
                <div className="row g-3">
                  {projects.map((project, index) => {
                    const stats = project.task_stats || project;
                    const sites = extractRows(project.sites);
                    const completion = Number(
                      stats.completion_percentage ??
                      project.completion_percentage ??
                      0
                    );

                    return (
                      <div
                        className="col-12 col-xl-6"
                        key={project.id || index}
                      >
                        <div className="border rounded-3 p-3 h-100">
                          <div className="d-flex justify-content-between gap-2">
                            <div>
                              <h6 className="fw-bold mb-1">
                                {project.name || project.project_name || "Unnamed project"}
                              </h6>
                              <small className="text-muted">
                                {project.project_code || project.location || ""}
                              </small>
                            </div>
                            <span className="badge bg-primary-subtle text-primary align-self-start">
                              {project.status || "—"}
                            </span>
                          </div>

                          <div className="row g-2 my-3">
                            <div className="col-6 col-md-3">
                              <small className="text-muted d-block">Tasks</small>
                              <strong>{number(stats.total_tasks)}</strong>
                            </div>
                            <div className="col-6 col-md-3">
                              <small className="text-muted d-block">Completed</small>
                              <strong>{number(stats.completed_tasks)}</strong>
                            </div>
                            <div className="col-6 col-md-3">
                              <small className="text-muted d-block">In progress</small>
                              <strong>{number(stats.in_progress_tasks)}</strong>
                            </div>
                            <div className="col-6 col-md-3">
                              <small className="text-muted d-block">Workers</small>
                              <strong>{number(project.assigned_employees)}</strong>
                            </div>
                          </div>

                          <div className="d-flex justify-content-between small mb-1">
                            <span className="text-muted">Task completion</span>
                            <strong>{completion.toFixed(1)}%</strong>
                          </div>
                          <div
                            className="progress mb-3"
                            style={{ height: 8 }}
                          >
                            <div
                              className="progress-bar"
                              role="progressbar"
                              style={{
                                width: `${Math.min(100, Math.max(0, completion))}%`,
                              }}
                              aria-valuenow={completion}
                              aria-valuemin="0"
                              aria-valuemax="100"
                            />
                          </div>

                          <div className="border-top pt-2">
                            <small className="fw-semibold text-muted">
                              CONSTRUCTION SITES ({sites.length})
                            </small>

                            {sites.length ? (
                              sites.map((site, siteIndex) => (
                                <div
                                  className="d-flex justify-content-between align-items-center py-2 border-bottom"
                                  key={site.id || siteIndex}
                                >
                                  <div>
                                    <div className="fw-semibold small">
                                      {site.name || site.site_name || "Unnamed site"}
                                    </div>
                                    <small className="text-muted">
                                      {site.address || site.site_code || ""}
                                    </small>
                                  </div>
                                  <div className="text-end">
                                    <span className="badge bg-light text-dark">
                                      {site.status || "—"}
                                    </span>
                                    <div className="small text-muted mt-1">
                                      {number(site.assigned_employees)} workers
                                    </div>
                                  </div>
                                </div>
                              ))
                            ) : (
                              <small className="text-muted d-block mt-2">
                                No sites recorded for this project.
                              </small>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center text-muted py-4">
                  No project records found for these filters.
                </div>
              )}
            </div>
          </div>

          <div className="text-muted small text-end">
            <FaChartLine className="me-1" />
            Report data is based on the filters currently applied.
          </div>
        </>
      )}
    </div>
  );
}
