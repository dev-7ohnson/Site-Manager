
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../api/axios";
import {
  FaBuilding,
  FaMapMarkerAlt,
  FaTasks,
  FaWallet,
  FaMoneyBillWave,
  FaUser,
  FaSignOutAlt,
  FaHome,
  FaSync,
  FaCalendarAlt,
  FaBriefcase,
  FaCheckCircle,
  FaClock,
  FaExclamationCircle,
} from "react-icons/fa";

const money = (amount, currency = "KES") =>
  `${currency} ${Number(amount || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const pretty = (value) =>
  String(value || "Not available").replaceAll("_", " ");

function StatusBadge({ status }) {
  const value = String(status || "UNKNOWN").toUpperCase();

  const color =
    value === "ACTIVE" ||
    value === "SUCCESS" ||
    value === "PAID" ||
    value === "COMPLETED"
      ? "success"
      : value === "PENDING" ||
        value === "PARTIALLY_PAID" ||
        value === "IN_PROGRESS"
      ? "warning"
      : value === "INACTIVE" ||
        value === "CANCELLED" ||
        value === "FAILED" ||
        value === "TERMINATED" ||
        value === "SUSPENDED"
      ? "danger"
      : "secondary";

  return (
    <span className={`badge rounded-pill text-bg-${color}`}>
      {pretty(value)}
    </span>
  );
}

function StatCard({ icon: Icon, label, value, note }) {
  return (
    <div className="col-12 col-sm-6 col-xl-3">
      <div className="card border-0 shadow-sm h-100">
        <div className="card-body d-flex align-items-center gap-3">
          <div
            className="rounded-3 bg-primary bg-opacity-10 text-primary d-flex align-items-center justify-content-center"
            style={{ width: 48, height: 48, flexShrink: 0 }}
          >
            <Icon size={21} />
          </div>

          <div className="min-w-0">
            <div className="text-muted small">{label}</div>
            <div className="fs-5 fw-bold text-dark">{value}</div>
            {note && <div className="text-muted small">{note}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

function EmptyState({ message }) {
  return (
    <div className="text-center py-5">
      <div className="text-muted mb-2">
        <FaExclamationCircle size={30} />
      </div>
      <p className="text-muted mb-0">{message}</p>
    </div>
  );
}

export default function EmployeePortal() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadDashboard() {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/employees/portal/dashboard/");
      setData(response.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to load your employee information. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const employee = data?.employee || {};
  const summary = data?.summary || {};

  const sites = data?.sites || [];
  const tasks = data?.tasks || [];
  const payroll = data?.payroll || [];
  const payments = data?.payments || [];

  const navigation = [
    { id: "overview", label: "Overview", icon: FaHome },
    { id: "company", label: "My Company", icon: FaBuilding },
    { id: "sites", label: "My Sites", icon: FaMapMarkerAlt },
    { id: "tasks", label: "My Tasks", icon: FaTasks },
    { id: "payroll", label: "My Payroll", icon: FaWallet },
    { id: "payments", label: "My Payments", icon: FaMoneyBillWave },
    { id: "profile", label: "My Profile", icon: FaUser },
  ];

  const pendingTasks = useMemo(
    () =>
      tasks.filter(
        (task) =>
          task.assignment_status === "ACTIVE" &&
          !["COMPLETED", "CANCELLED"].includes(task.task_status)
      ).length,
    [tasks]
  );

  if (loading && !data) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center bg-light">
        <div className="text-center">
          <div className="spinner-border text-primary mb-3" />
          <p className="text-muted mb-0">Loading your employee portal...</p>
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center bg-light p-3">
        <div className="card border-0 shadow-sm" style={{ maxWidth: 460 }}>
          <div className="card-body text-center p-4">
            <FaExclamationCircle className="text-danger mb-3" size={35} />
            <h5>We couldn't load your portal</h5>
            <p className="text-muted">{error}</p>
            <button
              className="btn btn-primary"
              onClick={loadDashboard}
            >
              <FaSync className="me-2" />
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  function renderOverview() {
    return (
      <>
        <div className="row g-3 mb-4">
          <StatCard
            icon={FaWallet}
            label="Total Net Salary"
            value={money(summary.total_net_salary, summary.currency)}
            note="Approved payroll"
          />
          <StatCard
            icon={FaCheckCircle}
            label="Total Paid"
            value={money(summary.total_paid, summary.currency)}
            note="Successful payments"
          />
          <StatCard
            icon={FaClock}
            label="Pending Amount"
            value={money(summary.total_pending, summary.currency)}
            note="Outstanding approved payroll"
          />
          <StatCard
            icon={FaMapMarkerAlt}
            label="Active Sites"
            value={`${summary.active_sites || 0} / 3`}
            note="Maximum simultaneous assignments"
          />
        </div>

        <div className="row g-3">
          <div className="col-12 col-xl-7">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-header bg-white border-0 pt-3 px-3">
                <div className="d-flex justify-content-between align-items-center">
                  <h6 className="fw-bold mb-0">My Current Sites</h6>
                  <button
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => setActiveTab("sites")}
                  >
                    View all
                  </button>
                </div>
              </div>

              <div className="card-body">
                {sites.filter((site) => site.assignment_status === "ACTIVE").length === 0 ? (
                  <EmptyState message="You currently have no active site assignments." />
                ) : (
                  sites
                    .filter((site) => site.assignment_status === "ACTIVE")
                    .map((site) => (
                      <div
                        key={site.assignment_id}
                        className="border rounded-3 p-3 mb-2"
                      >
                        <div className="d-flex justify-content-between gap-2">
                          <div>
                            <div className="fw-semibold">{site.site_name}</div>
                            <div className="small text-muted">
                              {site.project_name}
                            </div>
                            <div className="small text-muted mt-1">
                              <FaMapMarkerAlt className="me-1" />
                              {site.site_address}
                            </div>
                          </div>
                          <StatusBadge status={site.assignment_status} />
                        </div>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>

          <div className="col-12 col-xl-5">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-header bg-white border-0 pt-3 px-3">
                <div className="d-flex justify-content-between align-items-center">
                  <h6 className="fw-bold mb-0">My Tasks</h6>
                  <button
                    className="btn btn-sm btn-outline-primary"
                    onClick={() => setActiveTab("tasks")}
                  >
                    View all
                  </button>
                </div>
              </div>

              <div className="card-body">
                {tasks.filter((task) => task.assignment_status === "ACTIVE").length === 0 ? (
                  <EmptyState message="You have no active task assignments." />
                ) : (
                  tasks
                    .filter((task) => task.assignment_status === "ACTIVE")
                    .slice(0, 5)
                    .map((task) => (
                      <div
                        key={task.assignment_id}
                        className="border-bottom py-3"
                      >
                        <div className="d-flex justify-content-between gap-2">
                          <div className="fw-semibold">{task.title}</div>
                          <StatusBadge status={task.task_status} />
                        </div>
                        <div className="small text-muted mt-1">
                          {task.site || task.project}
                        </div>
                        <div className="progress mt-2" style={{ height: 7 }}>
                          <div
                            className="progress-bar"
                            role="progressbar"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(0, Number(task.progress_percentage || 0))
                              )}%`,
                            }}
                          />
                        </div>
                        <div className="small text-muted mt-1">
                          {task.progress_percentage || 0}% complete
                        </div>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="card border-0 shadow-sm mt-3">
          <div className="card-header bg-white border-0 pt-3 px-3">
            <h6 className="fw-bold mb-0">Recent Payments</h6>
          </div>
          <div className="card-body">
            {payments.length === 0 ? (
              <EmptyState message="Your payment history will appear here when payments are recorded." />
            ) : (
              <div className="table-responsive">
                <table className="table align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>Payroll Period</th>
                      <th>Amount</th>
                      <th>Payment Date</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.slice(0, 5).map((payment) => (
                      <tr key={payment.id}>
                        <td>{payment.period}</td>
                        <td className="fw-semibold">
                          {money(payment.amount, payment.currency)}
                        </td>
                        <td>{formatDate(payment.completed_at || payment.initiated_at)}</td>
                        <td><StatusBadge status={payment.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </>
    );
  }

  function renderCompany() {
    return (
      <div className="card border-0 shadow-sm">
        <div className="card-body p-4">
          <div className="d-flex align-items-center gap-3 mb-4">
            <div className="rounded-3 bg-primary bg-opacity-10 text-primary p-3">
              <FaBuilding size={28} />
            </div>
            <div>
              <h5 className="fw-bold mb-1">{employee.company}</h5>
              <div className="text-muted small">Your employer</div>
            </div>
          </div>

          <div className="row g-4">
            <div className="col-md-6">
              <div className="text-muted small">Employee Number</div>
              <div className="fw-semibold">{employee.employee_number || "—"}</div>
            </div>
            <div className="col-md-6">
              <div className="text-muted small">Job Category</div>
              <div className="fw-semibold">{employee.job_category || "—"}</div>
            </div>
            <div className="col-md-6">
              <div className="text-muted small">Date Joined</div>
              <div className="fw-semibold">{formatDate(employee.date_joined)}</div>
            </div>
            <div className="col-md-6">
              <div className="text-muted small">Employment Status</div>
              <StatusBadge status={employee.employment_status} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  function renderSites() {
    return (
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div>
              <h5 className="fw-bold mb-1">My Site Assignments</h5>
              <p className="text-muted small mb-0">
                You can be assigned to a maximum of three active sites at a time.
              </p>
            </div>
            <div className="fw-semibold">
              {summary.active_sites || 0} / 3 active
            </div>
          </div>

          {sites.length === 0 ? (
            <EmptyState message="No site assignments have been made for you yet." />
          ) : (
            <div className="table-responsive">
              <table className="table align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Site</th>
                    <th>Project</th>
                    <th>Location</th>
                    <th>Assigned From</th>
                    <th>Assigned Until</th>
                    <th>Assignment</th>
                    <th>Site Status</th>
                  </tr>
                </thead>
                <tbody>
                  {sites.map((site) => (
                    <tr key={site.assignment_id}>
                      <td className="fw-semibold">{site.site_name}</td>
                      <td>{site.project_name}</td>
                      <td>{site.site_address}</td>
                      <td>{formatDate(site.assigned_from)}</td>
                      <td>{formatDate(site.assigned_until)}</td>
                      <td><StatusBadge status={site.assignment_status} /></td>
                      <td><StatusBadge status={site.site_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  function renderTasks() {
    return (
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <h5 className="fw-bold mb-3">My Assigned Tasks</h5>

          {tasks.length === 0 ? (
            <EmptyState message="Your assigned tasks will appear here." />
          ) : (
            <div className="row g-3">
              {tasks.map((task) => (
                <div className="col-12 col-xl-6" key={task.assignment_id}>
                  <div className="border rounded-3 p-3 h-100">
                    <div className="d-flex justify-content-between gap-2 mb-2">
                      <h6 className="fw-bold mb-0">{task.title}</h6>
                      <StatusBadge status={task.assignment_status} />
                    </div>

                    <p className="text-muted small">{task.description || "No task description provided."}</p>

                    <div className="row g-2 small mb-3">
                      <div className="col-6">
                        <span className="text-muted">Project</span>
                        <div className="fw-semibold">{task.project}</div>
                      </div>
                      <div className="col-6">
                        <span className="text-muted">Site</span>
                        <div className="fw-semibold">{task.site || "Not specified"}</div>
                      </div>
                      <div className="col-6">
                        <span className="text-muted">Priority</span>
                        <div className="fw-semibold">{pretty(task.priority)}</div>
                      </div>
                      <div className="col-6">
                        <span className="text-muted">Due Date</span>
                        <div className="fw-semibold">{formatDate(task.due_date)}</div>
                      </div>
                    </div>

                    <div className="d-flex justify-content-between small mb-1">
                      <span className="text-muted">Progress</span>
                      <span className="fw-semibold">{task.progress_percentage || 0}%</span>
                    </div>
                    <div className="progress mb-2" style={{ height: 8 }}>
                      <div
                        className="progress-bar"
                        style={{
                          width: `${Math.min(100, Math.max(0, Number(task.progress_percentage || 0)))}%`,
                        }}
                      />
                    </div>

                    <div className="d-flex justify-content-between align-items-center">
                      <span className="small text-muted">
                        {task.progress_review_status
                          ? `Review: ${pretty(task.progress_review_status)}`
                          : "No progress submitted"}
                      </span>
                      <StatusBadge status={task.task_status} />
                    </div>

                    {task.notes && (
                      <div className="small mt-3">
                        <strong>Employer's notes:</strong> {task.notes}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  function renderPayroll() {
    return (
      <>
        <div className="row g-3 mb-3">
          <StatCard
            icon={FaWallet}
            label="Total Net Salary"
            value={money(summary.total_net_salary, summary.currency)}
          />
          <StatCard
            icon={FaCheckCircle}
            label="Paid"
            value={money(summary.total_paid, summary.currency)}
          />
          <StatCard
            icon={FaClock}
            label="Pending"
            value={money(summary.total_pending, summary.currency)}
          />
        </div>

        <div className="card border-0 shadow-sm">
          <div className="card-body">
            <h5 className="fw-bold mb-3">Payroll History</h5>

            {payroll.length === 0 ? (
              <EmptyState message="Your approved payroll records will appear here." />
            ) : (
              <div className="table-responsive">
                <table className="table align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>Period</th>
                      <th>Gross Pay</th>
                      <th>Deductions</th>
                      <th>Net Salary</th>
                      <th>Paid</th>
                      <th>Pending</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payroll.map((record) => (
                      <tr key={record.id}>
                        <td>
                          <div className="fw-semibold">{record.period}</div>
                          <div className="small text-muted">
                            {formatDate(record.period_start)} – {formatDate(record.period_end)}
                          </div>
                        </td>
                        <td>{money(record.gross_pay, record.currency)}</td>
                        <td>{money(record.deductions, record.currency)}</td>
                        <td className="fw-bold">{money(record.net_pay, record.currency)}</td>
                        <td className="text-success">
                          {money(record.paid_amount, record.currency)}
                        </td>
                        <td className="text-warning">
                          {money(record.pending_amount, record.currency)}
                        </td>
                        <td><StatusBadge status={record.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </>
    );
  }

  function renderPayments() {
    return (
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <h5 className="fw-bold mb-3">My Payment History</h5>

          {payments.length === 0 ? (
            <EmptyState message="You have no payment records yet." />
          ) : (
            <div className="table-responsive">
              <table className="table align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Payroll Period</th>
                    <th>Amount</th>
                    <th>Method</th>
                    <th>Reference</th>
                    <th>Initiated</th>
                    <th>Completed / Paid</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id}>
                      <td>{payment.period}</td>
                      <td className="fw-bold">{money(payment.amount, payment.currency)}</td>
                      <td>{pretty(payment.method)}</td>
                      <td>{payment.reference || "—"}</td>
                      <td>{formatDate(payment.initiated_at)}</td>
                      <td>
                        {payment.status === "SUCCESS"
                          ? formatDate(payment.completed_at)
                          : "Not completed"}
                      </td>
                      <td><StatusBadge status={payment.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  function renderProfile() {
    return (
      <div className="card border-0 shadow-sm">
        <div className="card-body p-4">
          <div className="d-flex align-items-center gap-3 mb-4">
            <div
              className="rounded-circle bg-primary bg-opacity-10 text-primary d-flex align-items-center justify-content-center"
              style={{ width: 64, height: 64 }}
            >
              <FaUser size={28} />
            </div>
            <div>
              <h5 className="fw-bold mb-1">{employee.full_name}</h5>
              <div className="text-muted">{employee.employee_number}</div>
            </div>
          </div>

          <div className="row g-4">
            <div className="col-md-6">
              <div className="text-muted small">Phone Number</div>
              <div className="fw-semibold">{employee.phone || "—"}</div>
            </div>
            <div className="col-md-6">
              <div className="text-muted small">Email Address</div>
              <div className="fw-semibold">{employee.email || "—"}</div>
            </div>
            <div className="col-md-6">
              <div className="text-muted small">Employer</div>
              <div className="fw-semibold">{employee.company || "—"}</div>
            </div>
            <div className="col-md-6">
              <div className="text-muted small">Job Category</div>
              <div className="fw-semibold">{employee.job_category || "—"}</div>
            </div>
            <div className="col-md-6">
              <div className="text-muted small">Employment Status</div>
              <StatusBadge status={employee.employment_status} />
            </div>
            <div className="col-md-6">
              <div className="text-muted small">Login Status</div>
              <StatusBadge status={employee.login_status} />
            </div>
          </div>

          <div className="alert alert-info mt-4 mb-0 small">
            Your employer manages your employment details and site assignments.
            Contact your employer if any information needs correction.
          </div>
        </div>
      </div>
    );
  }

  function renderContent() {
    switch (activeTab) {
      case "company":
        return renderCompany();
      case "sites":
        return renderSites();
      case "tasks":
        return renderTasks();
      case "payroll":
        return renderPayroll();
      case "payments":
        return renderPayments();
      case "profile":
        return renderProfile();
      default:
        return renderOverview();
    }
  }

  const currentPage = navigation.find((item) => item.id === activeTab);

  return (
    <div className="min-vh-100 bg-light">
      <header className="bg-white border-bottom sticky-top">
        <div className="container-fluid px-3 px-lg-4 py-3">
          <div className="d-flex justify-content-between align-items-center gap-3">
            <div>
              <div className="fw-bold text-primary fs-5">SITE MANAGER</div>
              <div className="small text-muted">Employee Portal</div>
            </div>

            <div className="d-flex align-items-center gap-3">
              <div className="text-end d-none d-sm-block">
                <div className="fw-semibold">{employee.full_name}</div>
                <div className="small text-muted">{employee.employee_number}</div>
              </div>
              <button
                className="btn btn-outline-danger btn-sm"
                onClick={handleLogout}
              >
                <FaSignOutAlt className="me-1" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="container-fluid px-3 px-lg-4 py-4">
        <div className="row g-4">
          <aside className="col-12 col-lg-3 col-xl-2">
            <div className="card border-0 shadow-sm">
              <div className="card-body p-2">
                <div className="px-3 py-3 mb-2">
                  <div className="small text-muted">SIGNED IN AS</div>
                  <div className="fw-bold">{employee.full_name}</div>
                  <div className="small text-muted">{employee.job_category}</div>
                </div>

                <nav className="nav nav-pills flex-column gap-1">
                  {navigation.map((item) => {
                    const Icon = item.icon;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        className={`nav-link text-start d-flex align-items-center gap-2 ${
                          activeTab === item.id
                            ? "active"
                            : "text-dark"
                        }`}
                      >
                        <Icon />
                        {item.label}
                      </button>
                    );
                  })}
                </nav>
              </div>
            </div>

            <div className="card border-0 shadow-sm mt-3">
              <div className="card-body">
                <div className="small text-muted mb-1">EMPLOYMENT STATUS</div>
                <StatusBadge status={employee.employment_status} />
                <div className="small text-muted mt-3">
                  Your employment and site status are managed by your employer.
                </div>
              </div>
            </div>
          </aside>

          <main className="col-12 col-lg-9 col-xl-10">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
              <div>
                <h4 className="fw-bold mb-1">
                  {activeTab === "overview"
                    ? `Welcome, ${employee.full_name?.split(" ")[0] || "Employee"}`
                    : currentPage?.label}
                </h4>
                <p className="text-muted mb-0">
                  {activeTab === "overview"
                    ? "Here is your employment, work and payment summary."
                    : "View your personal work information."}
                </p>
              </div>

              <button
                className="btn btn-outline-primary"
                onClick={loadDashboard}
                disabled={loading}
              >
                <FaSync className={`me-2 ${loading ? "fa-spin" : ""}`} />
                Refresh
              </button>
            </div>

            {error && (
              <div className="alert alert-danger">{error}</div>
            )}

            {loading && data && (
              <div className="alert alert-info py-2">
                Refreshing your information...
              </div>
            )}

            {renderContent()}

            <div className="text-center text-muted small py-4">
              SITE MANAGER · Employee Portal
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
