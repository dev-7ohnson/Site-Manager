import { useEffect, useMemo, useState } from "react";
import api from "../api/axios";

const unwrap = (data) =>
  Array.isArray(data) ? data : data?.results || [];

const money = (amount, currency = "KES") =>
  `${currency} ${Number(amount || 0).toLocaleString("en-KE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const errorMessage = (error) => {
  const data = error?.response?.data;
  if (!data) return error.message || "Something went wrong.";
  if (typeof data === "string") return data;

  return Object.entries(data)
    .map(([key, value]) =>
      `${key}: ${Array.isArray(value) ? value.join(", ") : value}`
    )
    .join(" | ");
};

const RATE_TYPES = ["HOURLY", "DAILY", "WEEKLY", "MONTHLY", "TASK"];

const COMPONENT_TYPES = ["ALLOWANCE", "BONUS", "DEDUCTION"];

const RECORD_STATUSES = [
  "DRAFT",
  "CALCULATED",
  "APPROVED",
  "PARTIALLY_PAID",
  "PAID",
  "CANCELLED",
];

function employeeName(employee) {
  return (
    employee?.full_name ||
    `${employee?.first_name || ""} ${employee?.last_name || ""}`.trim() ||
    employee?.username ||
    `Employee #${employee?.id}`
  );
}

function statusBadge(status) {
  const colors = {
    OPEN: "success",
    PROCESSING: "info",
    APPROVED: "primary",
    CLOSED: "secondary",
    DRAFT: "warning",
    CALCULATED: "info",
    PARTIALLY_PAID: "primary",
    PAID: "success",
    CANCELLED: "danger",
  };

  return (
    <span className={`badge bg-${colors[status] || "secondary"}`}>
      {(status || "UNKNOWN").replaceAll("_", " ")}
    </span>
  );
}

export default function Payroll() {
  const [tab, setTab] = useState("records");

  const [rates, setRates] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [records, setRecords] = useState([]);
  const [components, setComponents] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [categories, setCategories] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [calculatingRecordId, setCalculatingRecordId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

  const [showRateForm, setShowRateForm] = useState(false);
  const [showPeriodForm, setShowPeriodForm] = useState(false);
  const [showRecordForm, setShowRecordForm] = useState(false);
  const [showComponentForm, setShowComponentForm] = useState(false);
  const [showBulkGenerate, setShowBulkGenerate] = useState(false);
  const [showBulkComponent, setShowBulkComponent] = useState(false);
  const [editingRateId, setEditingRateId] = useState(null);
  const [editingPeriodId, setEditingPeriodId] = useState(null);
  const [editingRecordId, setEditingRecordId] = useState(null);
  const [editingComponentId, setEditingComponentId] = useState(null);

  const [rateForm, setRateForm] = useState({
    target_type: "employee",
    employee: "",
    job_category: "",
    rate_type: "HOURLY",
    amount: "",
    currency: "KES",
    overtime_multiplier: "1.5",
    effective_from: "",
    effective_until: "",
    is_active: true,
  });

  const [periodForm, setPeriodForm] = useState({
    company: "",
    name: "",
    start_date: "",
    end_date: "",
    payment_date: "",
  });

  const [recordForm, setRecordForm] = useState({
    period: "",
    employee: "",
    pay_rate: "",
    regular_hours: "0",
    overtime_hours: "0",
    days_worked: "0",
    tasks_completed: "0",
  });

  const [bulkGenerateForm, setBulkGenerateForm] = useState({
    period: "",
    target_type: "all",
    employee_ids: [],
    job_category_ids: [],
  });

  const [bulkComponentForm, setBulkComponentForm] = useState({
    payroll_record_ids: [],
    component_type: "ALLOWANCE",
    name: "",
    amount: "",
    description: "",
  });

  const [componentForm, setComponentForm] = useState({
    payroll_record: "",
    component_type: "ALLOWANCE",
    name: "",
    amount: "",
    description: "",
  });

  const loadData = async () => {
    setLoading(true);
    setError("");

    const endpoints = [
      "/payroll/rates/",
      "/payroll/periods/",
      "/payroll/records/",
      "/payroll/components/",
      "/employees/",
      "/companies/",
      "/employees/categories/",
    ];

    const labels = [
      "Pay rates",
      "Payroll periods",
      "Payroll records",
      "Payroll components",
      "Employees",
      "Companies",
      "Job categories",
    ];

    const setters = [
      setRates,
      setPeriods,
      setRecords,
      setComponents,
      setEmployees,
      setCompanies,
      setCategories,
    ];

    const responses = await Promise.allSettled(
      endpoints.map((endpoint) => api.get(endpoint))
    );

    const failed = [];

    responses.forEach((response, index) => {
      if (response.status === "fulfilled") {
        setters[index](unwrap(response.value.data));
      } else {
        setters[index]([]);
        failed.push(labels[index]);
      }
    });

    if (failed.length) {
      setError(
        `Some payroll information could not be loaded: ${failed.join(
          ", "
        )}. Check the relevant API permissions and endpoints.`
      );
    }

    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const notifySuccess = (message) => {
    setSuccess(message);
    setError("");
    window.setTimeout(() => setSuccess(""), 4000);
  };

  const activeRates = rates.filter((rate) => rate.is_active);

  const filteredRecords = useMemo(() => {
    return records.filter((record) => {
      const name = record.employee_name || "";
      const period = record.period_name || "";
      const status = record.status || "";

      return `${name} ${period} ${status}`
        .toLowerCase()
        .includes(search.toLowerCase());
    });
  }, [records, search]);

  const selectedEmployee = employees.find(
    (employee) => String(employee.id) === String(recordForm.employee)
  );
  const selectedEmployeeRates = rates.filter((rate) => {
    if (!rate.is_active) return false;
    const individualMatch = String(rate.employee) === String(recordForm.employee);
    const categoryId = selectedEmployee?.job_category ?? selectedEmployee?.job_category_id;
    const categoryMatch = !rate.employee && String(rate.job_category) === String(categoryId);
    return individualMatch || categoryMatch;
  }).sort((a, b) => {
    // Individual employee rates are shown first, matching backend precedence.
    return (a.employee ? 0 : 1) - (b.employee ? 0 : 1);
  });

  const totalNetPay = records.reduce(
    (total, record) => total + Number(record.net_pay || 0),
    0
  );

  const draftCount = records.filter(
    (record) => record.status === "DRAFT"
  ).length;

  const openPeriods = periods.filter(
    (period) => period.status === "OPEN"
  ).length;

  const createRate = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const { target_type, ...ratePayload } = rateForm;
      const payload = {
        ...ratePayload,
        employee: rateForm.target_type === "employee" ? Number(rateForm.employee) : null,
        job_category: rateForm.target_type === "category" ? Number(rateForm.job_category) : null,
        amount: Number(rateForm.amount),
        overtime_multiplier: Number(rateForm.overtime_multiplier),
        effective_until: rateForm.effective_until || null,
      };
      if (editingRateId) {
        await api.patch(`/payroll/rates/${editingRateId}/`, payload);
      } else {
        await api.post("/payroll/rates/", payload);
      }
      const wasEditing = Boolean(editingRateId);
      setEditingRateId(null);

      setRateForm({
        target_type: "employee",
        employee: "",
        job_category: "",
        rate_type: "HOURLY",
        amount: "",
        currency: "KES",
        overtime_multiplier: "1.5",
        effective_from: "",
        effective_until: "",
        is_active: true,
      });

      setShowRateForm(false);
      notifySuccess(wasEditing ? "Pay rate updated successfully." : "Pay rate created successfully.");
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleRate = async (rate) => {
    try {
      await api.patch(`/payroll/rates/${rate.id}/`, {
        is_active: !rate.is_active,
      });

      notifySuccess("Pay rate updated.");
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const createPeriod = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const payload = { ...periodForm, company: Number(periodForm.company), payment_date: periodForm.payment_date || null };
      if (editingPeriodId) {
        await api.patch(`/payroll/periods/${editingPeriodId}/`, payload);
      } else {
        await api.post("/payroll/periods/", payload);
      }
      const wasEditing = Boolean(editingPeriodId);
      setEditingPeriodId(null);

      setPeriodForm({
        company: "",
        name: "",
        start_date: "",
        end_date: "",
        payment_date: "",
      });

      setShowPeriodForm(false);
      notifySuccess(wasEditing ? "Payroll period updated." : "Payroll period created.");
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const createRecord = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const payload = {
        ...recordForm,
        period: Number(recordForm.period),
        employee: Number(recordForm.employee),
        pay_rate: Number(recordForm.pay_rate),
        regular_hours: Number(recordForm.regular_hours || 0),
        overtime_hours: Number(recordForm.overtime_hours || 0),
        days_worked: Number(recordForm.days_worked || 0),
        tasks_completed: Number(recordForm.tasks_completed || 0),
      };
      if (editingRecordId) {
        await api.patch(`/payroll/records/${editingRecordId}/`, payload);
      } else {
        await api.post("/payroll/records/", payload);
      }
      const wasEditing = Boolean(editingRecordId);
      setEditingRecordId(null);

      setRecordForm({
        period: "",
        employee: "",
        pay_rate: "",
        regular_hours: "0",
        overtime_hours: "0",
        days_worked: "0",
        tasks_completed: "0",
      });

      setShowRecordForm(false);
      notifySuccess(wasEditing ? "Payroll record updated." : "Draft payroll record created.");
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const createComponent = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const payload = {
        ...componentForm,
        payroll_record: Number(componentForm.payroll_record),
        amount: Number(componentForm.amount),
      };
      if (editingComponentId) {
        await api.patch(`/payroll/components/${editingComponentId}/`, payload);
      } else {
        await api.post("/payroll/components/", payload);
      }
      const wasEditing = Boolean(editingComponentId);
      setEditingComponentId(null);

      setComponentForm({
        payroll_record: "",
        component_type: "ALLOWANCE",
        name: "",
        amount: "",
        description: "",
      });

      setShowComponentForm(false);
      notifySuccess(wasEditing ? "Payroll component updated." : "Payroll component added.");
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const editRate = (rate) => {
    setEditingRateId(rate.id);
    setRateForm({
      target_type: rate.employee ? "employee" : "category",
      employee: rate.employee ? String(rate.employee) : "",
      job_category: rate.job_category ? String(rate.job_category) : "",
      rate_type: rate.rate_type, amount: String(rate.amount),
      currency: rate.currency || "KES",
      overtime_multiplier: String(rate.overtime_multiplier || 1.5),
      effective_from: rate.effective_from, effective_until: rate.effective_until || "",
      is_active: rate.is_active,
    });
    setShowRateForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const editPeriod = (period) => {
    setEditingPeriodId(period.id);
    setPeriodForm({ company: String(period.company), name: period.name, start_date: period.start_date, end_date: period.end_date, payment_date: period.payment_date || "" });
    setShowPeriodForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const editRecord = (record) => {
    setEditingRecordId(record.id);
    setRecordForm({ period: String(record.period), employee: String(record.employee), pay_rate: String(record.pay_rate || ""), regular_hours: String(record.regular_hours || 0), overtime_hours: String(record.overtime_hours || 0), days_worked: String(record.days_worked || 0), tasks_completed: String(record.tasks_completed || 0) });
    setShowRecordForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const editComponent = (component) => {
    setEditingComponentId(component.id);
    setComponentForm({ payroll_record: String(component.payroll_record), component_type: component.component_type, name: component.name, amount: String(component.amount), description: component.description || "" });
    setShowComponentForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteItem = async (endpoint, item, label) => {
    if (!window.confirm(`Delete ${label}? This action cannot be undone.`)) return;
    try {
      await api.delete(`${endpoint}${item.id}/`);
      notifySuccess(`${label} deleted successfully.`);
      await loadData();
    } catch (err) { setError(errorMessage(err)); }
  };

  const generateBulkPayroll = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = { period: Number(bulkGenerateForm.period), all_employees: bulkGenerateForm.target_type === "all" };
      if (bulkGenerateForm.target_type === "employees") payload.employee_ids = bulkGenerateForm.employee_ids.map(Number);
      if (bulkGenerateForm.target_type === "categories") payload.job_category_ids = bulkGenerateForm.job_category_ids.map(Number);
      const response = await api.post("/payroll/records/bulk-generate/", payload);
      const data = response.data || {};
      setShowBulkGenerate(false);
      setBulkGenerateForm({ period: "", target_type: "all", employee_ids: [], job_category_ids: [] });
      notifySuccess(`Bulk payroll complete: ${data.created_count ?? data.created_records?.length ?? 0} created, ${data.skipped_count ?? data.skipped_records?.length ?? 0} skipped.`);
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const applyBulkComponent = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await api.post("/payroll/components/bulk-apply/", {
        ...bulkComponentForm,
        payroll_record_ids: bulkComponentForm.payroll_record_ids.map(Number),
        amount: Number(bulkComponentForm.amount),
      });
      const affected = response.data?.employees_affected ?? bulkComponentForm.payroll_record_ids.length;
      setShowBulkComponent(false);
      setBulkComponentForm({ payroll_record_ids: [], component_type: "ALLOWANCE", name: "", amount: "", description: "" });
      notifySuccess(`Shared component applied to ${affected} payroll records.`);
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const calculateRecord = async (record) => {
    const isRecalculation = record.status === "CALCULATED";
    const employee = record.employee_name || `Employee #${record.employee}`;

    if (
      !window.confirm(
        `${isRecalculation ? "Recalculate" : "Calculate"} payroll for ${employee}?`
      )
    ) {
      return;
    }

    setCalculatingRecordId(record.id);
    setError("");
    setSuccess("");

    try {
      await api.post(`/payroll/records/${record.id}/calculate/`);
      notifySuccess(
        isRecalculation
          ? "Payroll recalculated successfully."
          : "Payroll calculated successfully."
      );
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setCalculatingRecordId(null);
    }
  };

  const approveRecord = async (record) => {
    if (
      !window.confirm(
        `Approve payroll record for ${record.employee_name || "this employee"}?`
      )
    ) {
      return;
    }

    try {
      await api.post(`/payroll/records/${record.id}/approve/`);
      notifySuccess("Payroll record approved.");
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const recordsForComponent = records.filter(
    (record) =>
      !["APPROVED", "PARTIALLY_PAID", "PAID", "CANCELLED"].includes(
        record.status
      )
  );

  if (loading) {
    return (
      <div className="container-fluid py-5 text-center">
        <div className="spinner-border text-primary" />
        <p className="text-muted mt-3">Loading payroll management...</p>
      </div>
    );
  }

  return (
    <div className="container-fluid py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Payroll Management</h3>
          <p className="text-muted mb-0">
            Manage employee pay rates, payroll periods and payroll records.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-outline-primary"
          onClick={loadData}
        >
          <i className="bi bi-arrow-clockwise me-2" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="alert alert-danger alert-dismissible">
          {error}
          <button
            type="button"
            className="btn-close"
            onClick={() => setError("")}
          />
        </div>
      )}

      {success && <div className="alert alert-success">{success}</div>}

      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Payroll records</div>
              <h3 className="fw-bold mb-0">{records.length}</h3>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Draft records</div>
              <h3 className="fw-bold text-warning mb-0">{draftCount}</h3>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Open periods</div>
              <h3 className="fw-bold text-success mb-0">{openPeriods}</h3>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Recorded net pay</div>
              <h5 className="fw-bold text-primary mb-0">
                {money(totalNetPay)}
              </h5>
              <small className="text-muted">
                Based on current record totals
              </small>
            </div>
          </div>
        </div>
      </div>

      <ul className="nav nav-tabs mb-4">
        {[
          ["records", "Payroll Records"],
          ["rates", "Pay Rates"],
          ["periods", "Payroll Periods"],
          ["components", "Components"],
        ].map(([value, label]) => (
          <li className="nav-item" key={value}>
            <button
              className={`nav-link ${tab === value ? "active" : ""}`}
              onClick={() => setTab(value)}
              type="button"
            >
              {label}
            </button>
          </li>
        ))}
      </ul>

      {/* PAYROLL RECORDS */}
      {tab === "records" && (
        <>
          <div className="d-flex flex-wrap justify-content-between gap-2 mb-3">
            <div className="d-flex flex-wrap gap-2">
              <button className="btn btn-outline-primary" type="button" onClick={() => setShowBulkGenerate(!showBulkGenerate)}>
                <i className="bi bi-people me-2" />Generate Bulk Payroll
              </button>
              <input
              className="form-control"
              style={{ maxWidth: 350 }}
              placeholder="Search employee, period or status..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            </div>

            <button
              className="btn btn-primary"
              onClick={() => setShowRecordForm(!showRecordForm)}
              type="button"
            >
              <i className="bi bi-plus-lg me-2" />
              Create Payroll Record
            </button>
          </div>

          {showBulkGenerate && (
            <div className="card border-0 shadow-sm mb-4">
              <div className="card-header bg-white fw-bold">Generate Payroll for a Group</div>
              <div className="card-body">
                <form onSubmit={generateBulkPayroll}>
                  <div className="row g-3">
                    <div className="col-md-4">
                      <label className="form-label">Payroll period *</label>
                      <select className="form-select" required value={bulkGenerateForm.period} onChange={(e) => setBulkGenerateForm({ ...bulkGenerateForm, period: e.target.value })}>
                        <option value="">Select open period</option>
                        {periods.filter((period) => period.status === "OPEN").map((period) => <option key={period.id} value={period.id}>{period.name}</option>)}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label">Generate for *</label>
                      <select className="form-select" value={bulkGenerateForm.target_type} onChange={(e) => setBulkGenerateForm({ ...bulkGenerateForm, target_type: e.target.value, employee_ids: [], job_category_ids: [] })}>
                        <option value="all">All company employees</option>
                        <option value="categories">Selected job categories</option>
                        <option value="employees">Selected employees</option>
                      </select>
                    </div>
                    {bulkGenerateForm.target_type === "categories" && <div className="col-md-4">
                      <label className="form-label">Job categories *</label>
                      <select multiple className="form-select" style={{ minHeight: 110 }} required value={bulkGenerateForm.job_category_ids} onChange={(e) => setBulkGenerateForm({ ...bulkGenerateForm, job_category_ids: Array.from(e.target.selectedOptions, (option) => option.value) })}>
                        {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                      </select><small className="text-muted">Hold Ctrl (or Cmd) to select multiple categories.</small>
                    </div>}
                    {bulkGenerateForm.target_type === "employees" && <div className="col-md-4">
                      <label className="form-label">Employees *</label>
                      <select multiple className="form-select" style={{ minHeight: 110 }} required value={bulkGenerateForm.employee_ids} onChange={(e) => setBulkGenerateForm({ ...bulkGenerateForm, employee_ids: Array.from(e.target.selectedOptions, (option) => option.value) })}>
                        {employees.map((employee) => <option key={employee.id} value={employee.id}>{employeeName(employee)}</option>)}
                      </select><small className="text-muted">Hold Ctrl (or Cmd) to select multiple employees.</small>
                    </div>}
                  </div>
                  <div className="alert alert-info mt-3 mb-0">Individual employee rates override job-category rates. Existing payroll records and employees without an applicable rate are skipped.</div>
                  <div className="mt-3 d-flex gap-2">
                    <button className="btn btn-primary" type="submit" disabled={saving || !bulkGenerateForm.period || (bulkGenerateForm.target_type === "categories" && !bulkGenerateForm.job_category_ids.length) || (bulkGenerateForm.target_type === "employees" && !bulkGenerateForm.employee_ids.length)}>{saving ? "Generating..." : "Generate Payroll"}</button>
                    <button className="btn btn-light" type="button" onClick={() => setShowBulkGenerate(false)}>Cancel</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {showRecordForm && (
            <div className="card border-0 shadow-sm mb-4">
              <div className="card-header bg-white fw-bold">
                Create Draft Payroll Record
              </div>
              <div className="card-body">
                <form onSubmit={createRecord}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Payroll period *</label>
                      <select
                        className="form-select"
                        required
                        value={recordForm.period}
                        onChange={(e) =>
                          setRecordForm({
                            ...recordForm,
                            period: e.target.value,
                          })
                        }
                      >
                        <option value="">Select open period</option>
                        {periods
                          .filter((period) => period.status === "OPEN")
                          .map((period) => (
                            <option key={period.id} value={period.id}>
                              {period.name}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Employee *</label>
                      <select
                        className="form-select"
                        required
                        value={recordForm.employee}
                        onChange={(e) =>
                          setRecordForm({
                            ...recordForm,
                            employee: e.target.value,
                            pay_rate: "",
                          })
                        }
                      >
                        <option value="">Select employee</option>
                        {employees.map((employee) => (
                          <option key={employee.id} value={employee.id}>
                            {employeeName(employee)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Employee pay rate *</label>
                      <select
                        className="form-select"
                        required
                        value={recordForm.pay_rate}
                        onChange={(e) =>
                          setRecordForm({
                            ...recordForm,
                            pay_rate: e.target.value,
                          })
                        }
                        disabled={!recordForm.employee}
                      >
                        <option value="">Select applicable rate</option>
                        {selectedEmployeeRates.map((rate) => (
                          <option key={rate.id} value={rate.id}>
                            {rate.rate_type} — {money(rate.amount, rate.currency)}
                          </option>
                        ))}
                      </select>
                      {recordForm.employee &&
                        selectedEmployeeRates.length === 0 && (
                          <small className="text-danger">
                            This employee has no active pay rate.
                          </small>
                        )}
                    </div>

                    <div className="col-md-2">
                      <label className="form-label">Regular hours</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        className="form-control"
                        value={recordForm.regular_hours}
                        onChange={(e) =>
                          setRecordForm({
                            ...recordForm,
                            regular_hours: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="col-md-2">
                      <label className="form-label">Overtime hours</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        className="form-control"
                        value={recordForm.overtime_hours}
                        onChange={(e) =>
                          setRecordForm({
                            ...recordForm,
                            overtime_hours: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="col-md-2">
                      <label className="form-label">Days worked</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        className="form-control"
                        value={recordForm.days_worked}
                        onChange={(e) =>
                          setRecordForm({
                            ...recordForm,
                            days_worked: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="col-md-2">
                      <label className="form-label">Tasks completed</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        className="form-control"
                        value={recordForm.tasks_completed}
                        onChange={(e) =>
                          setRecordForm({
                            ...recordForm,
                            tasks_completed: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="alert alert-info mt-3 mb-0">
                    This creates a DRAFT record. It does not calculate or pay
                    the employee.
                  </div>

                  <div className="mt-3 d-flex gap-2">
                    <button
                      className="btn btn-primary"
                      type="submit"
                      disabled={saving || selectedEmployeeRates.length === 0}
                    >
                      {saving ? "Saving..." : editingRecordId ? "Update Record" : "Create Draft"}
                    </button>
                    <button
                      className="btn btn-light"
                      type="button"
                      onClick={() => { setShowRecordForm(false); setEditingRecordId(null); }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <div className="card border-0 shadow-sm">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Employee</th>
                    <th>Payroll period</th>
                    <th>Regular hours</th>
                    <th>Overtime</th>
                    <th>Tasks</th>
                    <th>Gross pay</th>
                    <th>Deductions</th>
                    <th>Net pay</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((record) => (
                    <tr key={record.id}>
                      <td className="fw-semibold">
                        {record.employee_name || `Employee #${record.employee}`}
                      </td>
                      <td>
                        {record.period_name || `Period #${record.period}`}
                      </td>
                      <td>{record.regular_hours}</td>
                      <td>{record.overtime_hours}</td>
                      <td>{record.tasks_completed || 0}</td>
                      <td>
                        {money(record.gross_pay, record.currency || "KES")}
                      </td>
                      <td>
                        {money(
                          record.deductions_total,
                          record.currency || "KES"
                        )}
                      </td>
                      <td className="fw-semibold">
                        {money(record.net_pay, record.currency || "KES")}
                      </td>
                      <td>{statusBadge(record.status)}</td>
                      <td>
                        <div className="d-flex flex-wrap gap-1">
                          {(record.status === "DRAFT" || record.status === "CALCULATED") && (
                            <>
                              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => editRecord(record)}>Edit</button>
                              <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => deleteItem("/payroll/records/", record, `payroll record for ${record.employee_name || `Employee #${record.employee}`}`)}>Delete</button>
                            </>
                          )}
                          {(record.status === "DRAFT" ||
                            record.status === "CALCULATED") && (
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() => calculateRecord(record)}
                              disabled={calculatingRecordId === record.id}
                            >
                              {calculatingRecordId === record.id
                                ? "Calculating..."
                                : record.status === "CALCULATED"
                                ? "Recalculate"
                                : "Calculate"}
                            </button>
                          )}

                          {record.status === "CALCULATED" && (
                            <button
                              type="button"
                              className="btn btn-sm btn-success"
                              onClick={() => approveRecord(record)}
                              disabled={calculatingRecordId === record.id}
                            >
                              Approve
                            </button>
                          )}

                          {["APPROVED", "PARTIALLY_PAID", "PAID"].includes(
                            record.status
                          ) && (
                            <span className="text-muted small">Finalized</span>
                          )}

                          {record.status === "CANCELLED" && (
                            <span className="text-danger small">Cancelled</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredRecords.length === 0 && (
                    <tr>
                      <td colSpan="10" className="text-center py-4 text-muted">
                        No payroll records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* PAY RATES */}
      {tab === "rates" && (
        <>
          <div className="d-flex justify-content-end mb-3">
            <button
              className="btn btn-primary"
              onClick={() => setShowRateForm(!showRateForm)}
              type="button"
            >
              <i className="bi bi-plus-lg me-2" />
              Add Pay Rate
            </button>
          </div>

          {showRateForm && (
            <div className="card border-0 shadow-sm mb-4">
              <div className="card-header bg-white fw-bold">
                Create Employee Pay Rate
              </div>
              <div className="card-body">
                <form onSubmit={createRate}>
                  <div className="row g-3">
                    <div className="col-md-3">
                      <label className="form-label">Rate applies to *</label>
                      <select className="form-select" value={rateForm.target_type} onChange={(e) => setRateForm({ ...rateForm, target_type: e.target.value, employee: "", job_category: "" })}>
                        <option value="employee">Individual employee</option>
                        <option value="category">Job category</option>
                      </select>
                    </div>
                    {rateForm.target_type === "employee" ? <div className="col-md-3">
                      <label className="form-label">Employee *</label>
                      <select className="form-select" required value={rateForm.employee} onChange={(e) => setRateForm({ ...rateForm, employee: e.target.value })}>
                        <option value="">Select employee</option>
                        {employees.map((employee) => <option key={employee.id} value={employee.id}>{employeeName(employee)}</option>)}
                      </select>
                    </div> : <div className="col-md-3">
                      <label className="form-label">Job category *</label>
                      <select className="form-select" required value={rateForm.job_category} onChange={(e) => setRateForm({ ...rateForm, job_category: e.target.value })}>
                        <option value="">Select job category</option>
                        {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                      </select>
                    </div>}

                    <div className="col-md-2">
                      <label className="form-label">Rate type *</label>
                      <select
                        className="form-select"
                        value={rateForm.rate_type}
                        onChange={(e) =>
                          setRateForm({
                            ...rateForm,
                            rate_type: e.target.value,
                          })
                        }
                      >
                        {RATE_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-2">
                      <label className="form-label">Amount *</label>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        className="form-control"
                        required
                        value={rateForm.amount}
                        onChange={(e) =>
                          setRateForm({
                            ...rateForm,
                            amount: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="col-md-2">
                      <label className="form-label">Currency</label>
                      <input
                        className="form-control"
                        maxLength="3"
                        value={rateForm.currency}
                        onChange={(e) =>
                          setRateForm({
                            ...rateForm,
                            currency: e.target.value.toUpperCase(),
                          })
                        }
                      />
                    </div>

                    <div className="col-md-2">
                      <label className="form-label">Overtime multiplier</label>
                      <input
                        type="number"
                        min="1"
                        step="0.1"
                        className="form-control"
                        value={rateForm.overtime_multiplier}
                        onChange={(e) =>
                          setRateForm({
                            ...rateForm,
                            overtime_multiplier: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Effective from *</label>
                      <input
                        type="date"
                        className="form-control"
                        required
                        value={rateForm.effective_from}
                        onChange={(e) =>
                          setRateForm({
                            ...rateForm,
                            effective_from: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Effective until</label>
                      <input
                        type="date"
                        className="form-control"
                        value={rateForm.effective_until}
                        onChange={(e) =>
                          setRateForm({
                            ...rateForm,
                            effective_until: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="mt-3 d-flex gap-2">
                    <button
                      className="btn btn-primary"
                      type="submit"
                      disabled={saving}
                    >
                      {saving ? "Saving..." : editingRateId ? "Update Pay Rate" : "Save Pay Rate"}
                    </button>
                    <button
                      className="btn btn-light"
                      type="button"
                      onClick={() => { setShowRateForm(false); setEditingRateId(null); }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <div className="card border-0 shadow-sm">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Applies to</th>
                    <th>Rate type</th>
                    <th>Amount</th>
                    <th>Overtime multiplier</th>
                    <th>Effective from</th>
                    <th>Effective until</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rates.map((rate) => (
                    <tr key={rate.id}>
                      <td>
                        {rate.employee
                          ? (rate.employee_name || employeeName(employees.find((e) => String(e.id) === String(rate.employee))))
                          : (rate.category_name || categories.find((c) => String(c.id) === String(rate.job_category))?.name || `Category #${rate.job_category}`)}
                      </td>
                      <td>{rate.rate_type}</td>
                      <td className="fw-semibold">
                        {money(rate.amount, rate.currency)}
                      </td>
                      <td>{rate.overtime_multiplier}x</td>
                      <td>{rate.effective_from}</td>
                      <td>{rate.effective_until || "No end date"}</td>
                      <td>
                        <span
                          className={`badge ${
                            rate.is_active ? "bg-success" : "bg-secondary"
                          }`}
                        >
                          {rate.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <div className="d-flex flex-wrap gap-1">
                        <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => editRate(rate)}>Edit</button>
                        <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => deleteItem("/payroll/rates/", rate, "pay rate")}>Delete</button>
                        <button
                          className={`btn btn-sm ${
                            rate.is_active
                              ? "btn-outline-danger"
                              : "btn-outline-success"
                          }`}
                          onClick={() => toggleRate(rate)}
                        >
                          {rate.is_active ? "Deactivate" : "Activate"}
                        </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {rates.length === 0 && (
                    <tr>
                      <td colSpan="8" className="text-center py-4 text-muted">
                        No pay rates found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* PAYROLL PERIODS */}
      {tab === "periods" && (
        <>
          <div className="d-flex justify-content-end mb-3">
            <button
              className="btn btn-primary"
              onClick={() => setShowPeriodForm(!showPeriodForm)}
              type="button"
            >
              <i className="bi bi-plus-lg me-2" />
              Create Payroll Period
            </button>
          </div>

          {showPeriodForm && (
            <div className="card border-0 shadow-sm mb-4">
              <div className="card-header bg-white fw-bold">
                Create Payroll Period
              </div>
              <div className="card-body">
                <form onSubmit={createPeriod}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Company *</label>
                      <select
                        className="form-select"
                        required
                        value={periodForm.company}
                        onChange={(e) =>
                          setPeriodForm({
                            ...periodForm,
                            company: e.target.value,
                          })
                        }
                      >
                        <option value="">Select company</option>
                        {companies.map((company) => (
                          <option key={company.id} value={company.id}>
                            {company.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Period name *</label>
                      <input
                        className="form-control"
                        required
                        placeholder="e.g. December 2026 Payroll"
                        value={periodForm.name}
                        onChange={(e) =>
                          setPeriodForm({
                            ...periodForm,
                            name: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">Start date *</label>
                      <input
                        type="date"
                        className="form-control"
                        required
                        value={periodForm.start_date}
                        onChange={(e) =>
                          setPeriodForm({
                            ...periodForm,
                            start_date: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">End date *</label>
                      <input
                        type="date"
                        className="form-control"
                        required
                        value={periodForm.end_date}
                        onChange={(e) =>
                          setPeriodForm({
                            ...periodForm,
                            end_date: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">Payment date</label>
                      <input
                        type="date"
                        className="form-control"
                        value={periodForm.payment_date}
                        onChange={(e) =>
                          setPeriodForm({
                            ...periodForm,
                            payment_date: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="mt-3 d-flex gap-2">
                    <button
                      className="btn btn-primary"
                      type="submit"
                      disabled={saving}
                    >
                      {saving ? "Saving..." : editingPeriodId ? "Update Period" : "Create Period"}
                    </button>
                    <button
                      className="btn btn-light"
                      type="button"
                      onClick={() => { setShowPeriodForm(false); setEditingPeriodId(null); }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <div className="card border-0 shadow-sm">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Period</th>
                    <th>Company</th>
                    <th>Start date</th>
                    <th>End date</th>
                    <th>Payment date</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {periods.map((period) => (
                    <tr key={period.id}>
                      <td className="fw-semibold">{period.name}</td>
                      <td>
                        {period.company_name ||
                          companies.find((c) => c.id === period.company)?.name ||
                          `Company #${period.company}`}
                      </td>
                      <td>{period.start_date}</td>
                      <td>{period.end_date}</td>
                      <td>{period.payment_date || "Not set"}</td>
                      <td>{statusBadge(period.status)}</td>
                      <td>
                        {period.status === "OPEN" ? (
                          <div className="d-flex gap-1">
                            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => editPeriod(period)}>Edit</button>
                            <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => deleteItem("/payroll/periods/", period, "payroll period")}>Delete</button>
                          </div>
                        ) : <span className="text-muted small">Locked</span>}
                      </td>
                    </tr>
                  ))}

                  {periods.length === 0 && (
                    <tr>
                      <td colSpan="7" className="text-center py-4 text-muted">
                        No payroll periods found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* PAYROLL COMPONENTS */}
      {tab === "components" && (
        <>
          <div className="d-flex justify-content-end gap-2 mb-3">
            <button className="btn btn-outline-primary" type="button" onClick={() => setShowBulkComponent(!showBulkComponent)}>
              <i className="bi bi-people me-2" />Apply to Multiple Records
            </button>
            <button
              className="btn btn-primary"
              onClick={() => setShowComponentForm(!showComponentForm)}
              type="button"
            >
              <i className="bi bi-plus-lg me-2" />
              Add Component
            </button>
          </div>

          {showBulkComponent && (
            <div className="card border-0 shadow-sm mb-4">
              <div className="card-header bg-white fw-bold">Apply Shared Payroll Component</div>
              <div className="card-body">
                <form onSubmit={applyBulkComponent}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Payroll records *</label>
                      <select multiple className="form-select" style={{ minHeight: 140 }} required value={bulkComponentForm.payroll_record_ids} onChange={(e) => setBulkComponentForm({ ...bulkComponentForm, payroll_record_ids: Array.from(e.target.selectedOptions, (option) => option.value) })}>
                        {recordsForComponent.map((record) => <option key={record.id} value={record.id}>{record.employee_name || `Employee #${record.employee}`} — {record.period_name || `Period #${record.period}`} ({record.status})</option>)}
                      </select>
                      <small className="text-muted">Only draft or calculated payroll records can receive shared components. Hold Ctrl (or Cmd) to select multiple.</small>
                    </div>
                    <div className="col-md-2">
                      <label className="form-label">Type *</label>
                      <select className="form-select" value={bulkComponentForm.component_type} onChange={(e) => setBulkComponentForm({ ...bulkComponentForm, component_type: e.target.value })}>{COMPONENT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}</select>
                    </div>
                    <div className="col-md-2">
                      <label className="form-label">Name *</label>
                      <input className="form-control" required value={bulkComponentForm.name} onChange={(e) => setBulkComponentForm({ ...bulkComponentForm, name: e.target.value })} placeholder="Transport" />
                    </div>
                    <div className="col-md-2">
                      <label className="form-label">Amount per employee *</label>
                      <input type="number" min="0.01" step="0.01" className="form-control" required value={bulkComponentForm.amount} onChange={(e) => setBulkComponentForm({ ...bulkComponentForm, amount: e.target.value })} />
                    </div>
                    <div className="col-12">
                      <label className="form-label">Description</label>
                      <textarea className="form-control" rows="2" value={bulkComponentForm.description} onChange={(e) => setBulkComponentForm({ ...bulkComponentForm, description: e.target.value })} />
                    </div>
                  </div>
                  <div className="alert alert-info mt-3 mb-0">The amount entered is applied separately to every selected payroll record.</div>
                  <div className="mt-3 d-flex gap-2">
                    <button className="btn btn-primary" type="submit" disabled={saving || !bulkComponentForm.payroll_record_ids.length}>{saving ? "Applying..." : "Apply Component"}</button>
                    <button className="btn btn-light" type="button" onClick={() => setShowBulkComponent(false)}>Cancel</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {showComponentForm && (
            <div className="card border-0 shadow-sm mb-4">
              <div className="card-header bg-white fw-bold">
                Add Payroll Component
              </div>
              <div className="card-body">
                <form onSubmit={createComponent}>
                  <div className="row g-3">
                    <div className="col-md-4">
                      <label className="form-label">Payroll record *</label>
                      <select
                        className="form-select"
                        required
                        value={componentForm.payroll_record}
                        onChange={(e) =>
                          setComponentForm({
                            ...componentForm,
                            payroll_record: e.target.value,
                          })
                        }
                      >
                        <option value="">Select payroll record</option>
                        {recordsForComponent.map((record) => (
                          <option key={record.id} value={record.id}>
                            {record.employee_name || `Employee #${record.employee}`}{" "}
                            — {record.period_name || `Period #${record.period}`}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-3">
                      <label className="form-label">Component type *</label>
                      <select
                        className="form-select"
                        value={componentForm.component_type}
                        onChange={(e) =>
                          setComponentForm({
                            ...componentForm,
                            component_type: e.target.value,
                          })
                        }
                      >
                        {COMPONENT_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-3">
                      <label className="form-label">Component name *</label>
                      <input
                        className="form-control"
                        required
                        value={componentForm.name}
                        onChange={(e) =>
                          setComponentForm({
                            ...componentForm,
                            name: e.target.value,
                          })
                        }
                        placeholder="e.g. Transport allowance"
                      />
                    </div>

                    <div className="col-md-2">
                      <label className="form-label">Amount *</label>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        className="form-control"
                        required
                        value={componentForm.amount}
                        onChange={(e) =>
                          setComponentForm({
                            ...componentForm,
                            amount: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="col-12">
                      <label className="form-label">Description</label>
                      <textarea
                        className="form-control"
                        rows="2"
                        value={componentForm.description}
                        onChange={(e) =>
                          setComponentForm({
                            ...componentForm,
                            description: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="mt-3 d-flex gap-2">
                    <button
                      className="btn btn-primary"
                      type="submit"
                      disabled={saving}
                    >
                      {saving ? "Saving..." : editingComponentId ? "Update Component" : "Add Component"}
                    </button>
                    <button
                      className="btn btn-light"
                      type="button"
                      onClick={() => { setShowComponentForm(false); setEditingComponentId(null); }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <div className="card border-0 shadow-sm">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Payroll record</th>
                    <th>Type</th>
                    <th>Name</th>
                    <th>Amount</th>
                    <th>Description</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {components.map((component) => {
                    const record = records.find(
                      (item) => item.id === component.payroll_record
                    );

                    return (
                      <tr key={component.id}>
                        <td>
                          {record
                            ? `${record.employee_name || `Employee #${record.employee}`} — ${record.period_name || `Period #${record.period}`}`
                            : `Record #${component.payroll_record}`}
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              component.component_type === "DEDUCTION"
                                ? "bg-danger"
                                : component.component_type === "BONUS"
                                ? "bg-success"
                                : "bg-primary"
                            }`}
                          >
                            {component.component_type}
                          </span>
                        </td>
                        <td>{component.name}</td>
                        <td>{money(component.amount, record?.currency || "KES")}</td>
                        <td>{component.description || "—"}</td>
                        <td>
                          {record && ["DRAFT", "CALCULATED"].includes(record.status) ? (
                            <div className="d-flex gap-1">
                              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => editComponent(component)}>Edit</button>
                              <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => deleteItem("/payroll/components/", component, "payroll component")}>Delete</button>
                            </div>
                          ) : <span className="text-muted small">Locked</span>}
                        </td>
                      </tr>
                    );
                  })}

                  {components.length === 0 && (
                    <tr>
                      <td colSpan="6" className="text-center py-4 text-muted">
                        No payroll components found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}