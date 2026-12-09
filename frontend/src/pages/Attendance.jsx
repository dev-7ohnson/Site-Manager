
import { useEffect, useState } from "react";
import api from "../api/axios";

const ATTENDANCE_STATUSES = [
  "PRESENT", "ABSENT", "LATE", "HALF_DAY", "ON_LEAVE", "REST_DAY",
];

const BREAK_TYPES = ["LUNCH", "TEA", "REST", "OTHER"];

const LEAVE_TYPES = [
  "ANNUAL", "SICK", "COMPASSIONATE", "UNPAID",
  "MATERNITY", "PATERNITY", "OTHER",
];

const emptyAttendance = {
  employee: "",
  site: "",
  assignment: "",
  attendance_date: "",
  clock_in: "",
  clock_out: "",
  regular_hours: "0",
  overtime_hours: "0",
  status: "PRESENT",
  remarks: "",
};

const emptyBreak = {
  attendance: "",
  break_type: "LUNCH",
  break_start: "",
  break_end: "",
  notes: "",
};

const emptyLeave = {
  leave_type: "ANNUAL",
  start_date: "",
  end_date: "",
  reason: "",
};

const emptyCorrection = {
  attendance: "",
  requested_clock_in: "",
  requested_clock_out: "",
  reason: "",
};

function results(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

function dateText(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString();
}

function timeText(value) {
  if (!value) return "—";
  return String(value).slice(0, 5);
}

function errorText(err) {
  const data = err.response?.data;
  if (data && typeof data === "object") {
    return Object.entries(data)
      .map(([key, value]) =>
        `${key}: ${Array.isArray(value) ? value.join(", ") : typeof value === "object" ? JSON.stringify(value) : value}`
      )
      .join(" | ");
  }
  return "The request could not be completed. Please try again.";
}

function badge(status) {
  const colors = {
    PRESENT: "success",
    APPROVED: "success",
    LATE: "warning",
    PENDING: "warning",
    HALF_DAY: "info",
    REJECTED: "danger",
    ABSENT: "danger",
    CANCELLED: "secondary",
    ON_LEAVE: "primary",
    REST_DAY: "secondary",
  };

  return (
    <span className={`badge text-bg-${colors[status] || "secondary"}`}>
      {status?.replaceAll("_", " ") || "—"}
    </span>
  );
}

export default function Attendance() {
  const [tab, setTab] = useState("records");

  const [records, setRecords] = useState([]);
  const [breaks, setBreaks] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [sites, setSites] = useState([]);
  const [assignments, setAssignments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

  const [formType, setFormType] = useState("");
  const [editingRecord, setEditingRecord] = useState(null);

  const [attendanceForm, setAttendanceForm] = useState(emptyAttendance);
  const [breakForm, setBreakForm] = useState(emptyBreak);
  const [leaveForm, setLeaveForm] = useState(emptyLeave);
  const [correctionForm, setCorrectionForm] = useState(emptyCorrection);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [
        attendanceRes,
        breaksRes,
        leavesRes,
        correctionsRes,
        employeesRes,
        sitesRes,
        assignmentsRes,
      ] = await Promise.all([
        api.get("/attendance/"),
        api.get("/attendance/breaks/"),
        api.get("/attendance/leave/"),
        api.get("/attendance/corrections/"),
        api.get("/employees/"),
        api.get("/projects/sites/"),
        api.get("/employees/assignments/"),
      ]);

      setRecords(results(attendanceRes.data));
      setBreaks(results(breaksRes.data));
      setLeaves(results(leavesRes.data));
      setCorrections(results(correctionsRes.data));
      setEmployees(results(employeesRes.data));
      setSites(results(sitesRes.data));
      setAssignments(results(assignmentsRes.data));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }

  function openForm(type) {
    setFormType(type);
    setEditingRecord(null);
    setError("");
    setSuccess("");
    setAttendanceForm(emptyAttendance);
    setBreakForm(emptyBreak);
    setLeaveForm(emptyLeave);
    setCorrectionForm(emptyCorrection);
  }

  function closeForm() {
    setFormType("");
    setEditingRecord(null);
  }

  async function saveAttendance(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      ...attendanceForm,
      employee: Number(attendanceForm.employee),
      site: attendanceForm.site ? Number(attendanceForm.site) : null,
      assignment: attendanceForm.assignment
        ? Number(attendanceForm.assignment)
        : null,
      regular_hours: Number(attendanceForm.regular_hours || 0),
      overtime_hours: Number(attendanceForm.overtime_hours || 0),
      clock_in: attendanceForm.clock_in || null,
      clock_out: attendanceForm.clock_out || null,
    };

    try {
      if (editingRecord) {
        await api.patch(`/attendance/${editingRecord.id}/`, payload);
        setSuccess("Attendance record updated.");
      } else {
        await api.post("/attendance/", payload);
        setSuccess("Attendance record created.");
      }

      closeForm();
      await loadData();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  function editAttendance(record) {
    setEditingRecord(record);
    setAttendanceForm({
      employee: record.employee || "",
      site: record.site || "",
      assignment: record.assignment || "",
      attendance_date: record.attendance_date || "",
      clock_in: timeText(record.clock_in) === "—" ? "" : timeText(record.clock_in),
      clock_out: timeText(record.clock_out) === "—" ? "" : timeText(record.clock_out),
      regular_hours: record.regular_hours ?? "0",
      overtime_hours: record.overtime_hours ?? "0",
      status: record.status || "PRESENT",
      remarks: record.remarks || "",
    });
    setFormType("attendance");
    setError("");
  }

  async function deleteAttendance(record) {
    if (!window.confirm("Delete this attendance record?")) return;

    try {
      await api.delete(`/attendance/${record.id}/`);
      setSuccess("Attendance record deleted.");
      await loadData();
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function saveBreak(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      ...breakForm,
      attendance: Number(breakForm.attendance),
    };

    try {
      await api.post("/attendance/breaks/", payload);
      setSuccess("Break recorded successfully.");
      closeForm();
      await loadData();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function saveLeave(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      // The backend associates the leave request with the logged-in employee.
      await api.post("/attendance/leave/", leaveForm);
      setSuccess("Leave request submitted successfully.");
      closeForm();
      await loadData();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function reviewLeave(leave, status) {
    const review_notes = window.prompt(
      `Optional review notes for ${status.toLowerCase()}:`
    );

    if (review_notes === null) return;

    try {
      await api.patch(`/attendance/leave/${leave.id}/review/`, {
        status,
        review_notes,
      });
      setSuccess(`Leave request ${status.toLowerCase()}.`);
      await loadData();
    } catch (err) {
      setError(errorText(err));
    }
  }

  async function saveCorrection(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      ...correctionForm,
      attendance: Number(correctionForm.attendance),
    };

    try {
      // The backend sets requested_by to the logged-in employee.
      await api.post("/attendance/corrections/", payload);
      setSuccess("Attendance correction request submitted.");
      closeForm();
      await loadData();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  async function reviewCorrection(correction, status) {
    const review_notes = window.prompt(
      `Optional review notes for ${status.toLowerCase()}:`
    );

    if (review_notes === null) return;

    try {
      await api.patch(
        `/attendance/corrections/${correction.id}/review/`,
        { status, review_notes }
      );
      setSuccess(`Correction request ${status.toLowerCase()}.`);
      await loadData();
    } catch (err) {
      setError(errorText(err));
    }
  }

  const filteredRecords = records.filter((item) => {
    const term = search.toLowerCase();
    return (
      item.employee_name?.toLowerCase().includes(term) ||
      item.site_name?.toLowerCase().includes(term) ||
      item.status?.toLowerCase().includes(term) ||
      item.attendance_date?.includes(term)
    );
  });

  const filteredBreaks = breaks.filter((item) => {
    const term = search.toLowerCase();
    return (
      item.break_type?.toLowerCase().includes(term) ||
      item.attendance?.toString().includes(term)
    );
  });

  const filteredLeaves = leaves.filter((item) => {
    const term = search.toLowerCase();
    return (
      item.employee_name?.toLowerCase().includes(term) ||
      item.leave_type?.toLowerCase().includes(term) ||
      item.status?.toLowerCase().includes(term)
    );
  });

  const filteredCorrections = corrections.filter((item) => {
    const term = search.toLowerCase();
    return (
      item.employee_name?.toLowerCase().includes(term) ||
      item.status?.toLowerCase().includes(term) ||
      item.reason?.toLowerCase().includes(term)
    );
  });

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" />
        <p className="mt-2">Loading attendance management...</p>
      </div>
    );
  }

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Attendance Management</h3>
          <p className="text-muted mb-0">
            Track working hours, breaks, leave and attendance corrections.
          </p>
        </div>

        <div className="d-flex flex-wrap gap-2">
          {tab === "records" && (
            <button className="btn btn-primary" onClick={() => openForm("attendance")}>
              <i className="bi bi-plus-lg me-2" /> Record Attendance
            </button>
          )}
          {tab === "breaks" && (
            <button className="btn btn-primary" onClick={() => openForm("break")}>
              <i className="bi bi-plus-lg me-2" /> Record Break
            </button>
          )}
          {tab === "leaves" && (
            <button className="btn btn-primary" onClick={() => openForm("leave")}>
              <i className="bi bi-plus-lg me-2" /> Apply for Leave
            </button>
          )}
          {tab === "corrections" && (
            <button className="btn btn-primary" onClick={() => openForm("correction")}>
              <i className="bi bi-plus-lg me-2" /> Request Correction
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="alert alert-danger alert-dismissible">
          {error}
          <button className="btn-close" onClick={() => setError("")} />
        </div>
      )}

      {success && (
        <div className="alert alert-success alert-dismissible">
          {success}
          <button className="btn-close" onClick={() => setSuccess("")} />
        </div>
      )}

      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <small className="text-muted">Attendance Records</small>
              <h3 className="fw-bold mb-0">{records.length}</h3>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <small className="text-muted">Present</small>
              <h3 className="fw-bold mb-0">
                {records.filter((r) => r.status === "PRESENT").length}
              </h3>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <small className="text-muted">Pending Leave Requests</small>
              <h3 className="fw-bold mb-0">
                {leaves.filter((l) => l.status === "PENDING").length}
              </h3>
            </div>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <small className="text-muted">Pending Corrections</small>
              <h3 className="fw-bold mb-0">
                {corrections.filter((c) => c.status === "PENDING").length}
              </h3>
            </div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-body pb-0">
          <ul className="nav nav-tabs">
            {[
              ["records", "Attendance Records", records.length],
              ["breaks", "Breaks", breaks.length],
              ["leaves", "Leave Requests", leaves.length],
              ["corrections", "Corrections", corrections.length],
            ].map(([key, label, count]) => (
              <li className="nav-item" key={key}>
                <button
                  className={`nav-link ${tab === key ? "active" : ""}`}
                  onClick={() => {
                    setTab(key);
                    closeForm();
                    setSearch("");
                    setError("");
                  }}
                >
                  {label} ({count})
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="card-body">
          {formType === "attendance" && (
            <form onSubmit={saveAttendance}>
              <h5 className="fw-bold mb-3">
                {editingRecord ? "Update Attendance" : "Record Employee Attendance"}
              </h5>

              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label">Employee *</label>
                  <select
                    className="form-select"
                    value={attendanceForm.employee}
                    onChange={(e) => setAttendanceForm({ ...attendanceForm, employee: e.target.value })}
                    required
                  >
                    <option value="">Select employee</option>
                    {employees.map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.full_name || `${employee.first_name} ${employee.last_name}`} — {employee.employee_number}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-6">
                  <label className="form-label">Construction Site</label>
                  <select
                    className="form-select"
                    value={attendanceForm.site}
                    onChange={(e) => setAttendanceForm({ ...attendanceForm, site: e.target.value, assignment: "" })}
                  >
                    <option value="">Select site</option>
                    {sites.map((site) => (
                      <option key={site.id} value={site.id}>{site.name}</option>
                    ))}
                  </select>
                </div>

                <div className="col-md-6">
                  <label className="form-label">Site Assignment</label>
                  <select
                    className="form-select"
                    value={attendanceForm.assignment}
                    onChange={(e) => setAttendanceForm({ ...attendanceForm, assignment: e.target.value })}
                  >
                    <option value="">Select assignment (optional)</option>
                    {assignments
                      .filter((a) =>
                        (!attendanceForm.employee || String(a.employee) === String(attendanceForm.employee)) &&
                        (!attendanceForm.site || String(a.site) === String(attendanceForm.site))
                      )
                      .map((a) => (
                        <option key={a.id} value={a.id}>Assignment #{a.id}</option>
                      ))}
                  </select>
                </div>

                <div className="col-md-6">
                  <label className="form-label">Attendance Date *</label>
                  <input
                    type="date"
                    className="form-control"
                    value={attendanceForm.attendance_date}
                    onChange={(e) => setAttendanceForm({ ...attendanceForm, attendance_date: e.target.value })}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Clock In</label>
                  <input
                    type="time"
                    className="form-control"
                    value={attendanceForm.clock_in}
                    onChange={(e) => setAttendanceForm({ ...attendanceForm, clock_in: e.target.value })}
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Clock Out</label>
                  <input
                    type="time"
                    className="form-control"
                    value={attendanceForm.clock_out}
                    onChange={(e) => setAttendanceForm({ ...attendanceForm, clock_out: e.target.value })}
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label">Regular Hours</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    value={attendanceForm.regular_hours}
                    onChange={(e) => setAttendanceForm({ ...attendanceForm, regular_hours: e.target.value })}
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label">Overtime Hours</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    value={attendanceForm.overtime_hours}
                    onChange={(e) => setAttendanceForm({ ...attendanceForm, overtime_hours: e.target.value })}
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label">Status *</label>
                  <select
                    className="form-select"
                    value={attendanceForm.status}
                    onChange={(e) => setAttendanceForm({ ...attendanceForm, status: e.target.value })}
                  >
                    {ATTENDANCE_STATUSES.map((status) => (
                      <option key={status} value={status}>{status.replaceAll("_", " ")}</option>
                    ))}
                  </select>
                </div>

                <div className="col-12">
                  <label className="form-label">Remarks</label>
                  <textarea
                    className="form-control"
                    rows="2"
                    value={attendanceForm.remarks}
                    onChange={(e) => setAttendanceForm({ ...attendanceForm, remarks: e.target.value })}
                  />
                </div>
              </div>

              <div className="d-flex gap-2 mt-4">
                <button className="btn btn-primary" disabled={saving}>
                  {saving ? "Saving..." : editingRecord ? "Update Record" : "Save Attendance"}
                </button>
                <button type="button" className="btn btn-outline-secondary" onClick={closeForm}>Cancel</button>
              </div>
            </form>
          )}

          {formType === "break" && (
            <form onSubmit={saveBreak}>
              <h5 className="fw-bold mb-3">Record Employee Break</h5>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label">Attendance Record *</label>
                  <select
                    className="form-select"
                    value={breakForm.attendance}
                    onChange={(e) => setBreakForm({ ...breakForm, attendance: e.target.value })}
                    required
                  >
                    <option value="">Select attendance record</option>
                    {records.map((record) => (
                      <option key={record.id} value={record.id}>
                        #{record.id} — {record.employee_name} — {record.attendance_date}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Break Type *</label>
                  <select
                    className="form-select"
                    value={breakForm.break_type}
                    onChange={(e) => setBreakForm({ ...breakForm, break_type: e.target.value })}
                  >
                    {BREAK_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Break Start *</label>
                  <input
                    type="datetime-local"
                    className="form-control"
                    value={breakForm.break_start}
                    onChange={(e) => setBreakForm({ ...breakForm, break_start: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Break End *</label>
                  <input
                    type="datetime-local"
                    className="form-control"
                    value={breakForm.break_end}
                    onChange={(e) => setBreakForm({ ...breakForm, break_end: e.target.value })}
                    required
                  />
                </div>
                <div className="col-12">
                  <label className="form-label">Notes</label>
                  <textarea
                    className="form-control"
                    rows="2"
                    value={breakForm.notes}
                    onChange={(e) => setBreakForm({ ...breakForm, notes: e.target.value })}
                  />
                </div>
              </div>
              <div className="d-flex gap-2 mt-4">
                <button className="btn btn-primary" disabled={saving}>{saving ? "Saving..." : "Save Break"}</button>
                <button type="button" className="btn btn-outline-secondary" onClick={closeForm}>Cancel</button>
              </div>
            </form>
          )}

          {formType === "leave" && (
            <form onSubmit={saveLeave}>
              <h5 className="fw-bold mb-3">Submit Leave Request</h5>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label">Leave Type *</label>
                  <select
                    className="form-select"
                    value={leaveForm.leave_type}
                    onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })}
                  >
                    {LEAVE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Start Date *</label>
                  <input
                    type="date"
                    className="form-control"
                    value={leaveForm.start_date}
                    onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">End Date *</label>
                  <input
                    type="date"
                    className="form-control"
                    value={leaveForm.end_date}
                    onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
                    required
                  />
                </div>
                <div className="col-12">
                  <label className="form-label">Reason *</label>
                  <textarea
                    className="form-control"
                    rows="3"
                    value={leaveForm.reason}
                    onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="d-flex gap-2 mt-4">
                <button className="btn btn-primary" disabled={saving}>{saving ? "Submitting..." : "Submit Leave Request"}</button>
                <button type="button" className="btn btn-outline-secondary" onClick={closeForm}>Cancel</button>
              </div>
              <small className="text-muted d-block mt-3">
                The backend links this request to the currently signed-in employee account.
              </small>
            </form>
          )}

          {formType === "correction" && (
            <form onSubmit={saveCorrection}>
              <h5 className="fw-bold mb-3">Request Attendance Correction</h5>
              <div className="row g-3">
                <div className="col-12">
                  <label className="form-label">Attendance Record *</label>
                  <select
                    className="form-select"
                    value={correctionForm.attendance}
                    onChange={(e) => setCorrectionForm({ ...correctionForm, attendance: e.target.value })}
                    required
                  >
                    <option value="">Select attendance record</option>
                    {records.map((record) => (
                      <option key={record.id} value={record.id}>
                        #{record.id} — {record.employee_name} — {record.attendance_date}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="form-label">Requested Clock In *</label>
                  <input
                    type="time"
                    className="form-control"
                    value={correctionForm.requested_clock_in}
                    onChange={(e) => setCorrectionForm({ ...correctionForm, requested_clock_in: e.target.value })}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Requested Clock Out *</label>
                  <input
                    type="time"
                    className="form-control"
                    value={correctionForm.requested_clock_out}
                    onChange={(e) => setCorrectionForm({ ...correctionForm, requested_clock_out: e.target.value })}
                    required
                  />
                </div>
                <div className="col-12">
                  <label className="form-label">Reason for Correction *</label>
                  <textarea
                    className="form-control"
                    rows="3"
                    value={correctionForm.reason}
                    onChange={(e) => setCorrectionForm({ ...correctionForm, reason: e.target.value })}
                    required
                  />
                </div>
              </div>
              <div className="d-flex gap-2 mt-4">
                <button className="btn btn-primary" disabled={saving}>{saving ? "Submitting..." : "Submit Correction"}</button>
                <button type="button" className="btn btn-outline-secondary" onClick={closeForm}>Cancel</button>
              </div>
            </form>
          )}

          {!formType && (
            <>
              <div className="mb-3">
                <input
                  className="form-control"
                  placeholder="Search records..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              {tab === "records" && (
                <div className="table-responsive">
                  <table className="table table-hover align-middle">
                    <thead className="table-light">
                      <tr>
                        <th>Employee</th><th>Site</th><th>Date</th>
                        <th>Clock In</th><th>Clock Out</th>
                        <th>Regular Hrs</th><th>Overtime</th><th>Status</th><th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRecords.map((record) => (
                        <tr key={record.id}>
                          <td>{record.employee_name || `Employee #${record.employee}`}</td>
                          <td>{record.site_name || "—"}</td>
                          <td>{dateText(record.attendance_date)}</td>
                          <td>{timeText(record.clock_in)}</td>
                          <td>{timeText(record.clock_out)}</td>
                          <td>{record.regular_hours ?? "—"}</td>
                          <td>{record.overtime_hours ?? "—"}</td>
                          <td>{badge(record.status)}</td>
                          <td>
                            <div className="d-flex gap-1">
                              <button className="btn btn-sm btn-outline-secondary" onClick={() => editAttendance(record)}>Edit</button>
                              <button className="btn btn-sm btn-outline-danger" onClick={() => deleteAttendance(record)}>Delete</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filteredRecords.length === 0 && <tr><td colSpan="9" className="text-center text-muted py-4">No attendance records found.</td></tr>}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === "breaks" && (
                <div className="table-responsive">
                  <table className="table table-hover align-middle">
                    <thead className="table-light">
                      <tr><th>Attendance ID</th><th>Break Type</th><th>Start</th><th>End</th><th>Notes</th></tr>
                    </thead>
                    <tbody>
                      {filteredBreaks.map((item) => (
                        <tr key={item.id}>
                          <td>#{item.attendance}</td>
                          <td>{item.break_type}</td>
                          <td>{item.break_start ? new Date(item.break_start).toLocaleString() : "—"}</td>
                          <td>{item.break_end ? new Date(item.break_end).toLocaleString() : "—"}</td>
                          <td>{item.notes || "—"}</td>
                        </tr>
                      ))}
                      {filteredBreaks.length === 0 && <tr><td colSpan="5" className="text-center text-muted py-4">No breaks recorded.</td></tr>}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === "leaves" && (
                <div className="table-responsive">
                  <table className="table table-hover align-middle">
                    <thead className="table-light">
                      <tr><th>Employee</th><th>Leave Type</th><th>From</th><th>To</th><th>Reason</th><th>Status</th><th>Review</th></tr>
                    </thead>
                    <tbody>
                      {filteredLeaves.map((item) => (
                        <tr key={item.id}>
                          <td>{item.employee_name || `Employee #${item.employee}`}</td>
                          <td>{item.leave_type}</td>
                          <td>{dateText(item.start_date)}</td>
                          <td>{dateText(item.end_date)}</td>
                          <td>{item.reason}</td>
                          <td>{badge(item.status)}</td>
                          <td>
                            {item.status === "PENDING" ? (
                              <div className="d-flex gap-1">
                                <button className="btn btn-sm btn-success" onClick={() => reviewLeave(item, "APPROVED")}>Approve</button>
                                <button className="btn btn-sm btn-outline-danger" onClick={() => reviewLeave(item, "REJECTED")}>Reject</button>
                              </div>
                            ) : "—"}
                          </td>
                        </tr>
                      ))}
                      {filteredLeaves.length === 0 && <tr><td colSpan="7" className="text-center text-muted py-4">No leave requests found.</td></tr>}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === "corrections" && (
                <div className="table-responsive">
                  <table className="table table-hover align-middle">
                    <thead className="table-light">
                      <tr><th>Employee</th><th>Attendance ID</th><th>Requested In</th><th>Requested Out</th><th>Reason</th><th>Status</th><th>Review</th></tr>
                    </thead>
                    <tbody>
                      {filteredCorrections.map((item) => (
                        <tr key={item.id}>
                          <td>{item.employee_name || "—"}</td>
                          <td>#{item.attendance}</td>
                          <td>{timeText(item.requested_clock_in)}</td>
                          <td>{timeText(item.requested_clock_out)}</td>
                          <td>{item.reason}</td>
                          <td>{badge(item.status)}</td>
                          <td>
                            {item.status === "PENDING" ? (
                              <div className="d-flex gap-1">
                                <button className="btn btn-sm btn-success" onClick={() => reviewCorrection(item, "APPROVED")}>Approve</button>
                                <button className="btn btn-sm btn-outline-danger" onClick={() => reviewCorrection(item, "REJECTED")}>Reject</button>
                              </div>
                            ) : "—"}
                          </td>
                        </tr>
                      ))}
                      {filteredCorrections.length === 0 && <tr><td colSpan="7" className="text-center text-muted py-4">No correction requests found.</td></tr>}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
