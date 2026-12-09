import { useEffect, useState } from "react";
import api from "../api/axios";

const unwrap = (data) => {
  if (Array.isArray(data)) return data;
  return data?.results || [];
};

const errorMessage = (error) => {
  const data = error?.response?.data;
  if (!data) return error.message || "Something went wrong.";
  if (typeof data === "string") return data;
  return Object.entries(data)
    .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(", ") : value}`)
    .join(" | ");
};

const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"];
const STATUSES = [
  "PENDING",
  "IN_PROGRESS",
  "UNDER_REVIEW",
  "COMPLETED",
  "CANCELLED",
  "ON_HOLD",
];

export default function Tasks() {
  const [tab, setTab] = useState("tasks");
  const [tasks, setTasks] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [progress, setProgress] = useState([]);
  const [projects, setProjects] = useState([]);
  const [sites, setSites] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

  const [showTaskForm, setShowTaskForm] = useState(false);
  const [showAssignmentForm, setShowAssignmentForm] = useState(false);
  const [showProgressForm, setShowProgressForm] = useState(false);

  const [taskForm, setTaskForm] = useState({
    project: "",
    site: "",
    title: "",
    description: "",
    priority: "MEDIUM",
    status: "PENDING",
    start_date: "",
    due_date: "",
    estimated_hours: "",
  });

  const [assignmentForm, setAssignmentForm] = useState({
    task: "",
    employee: "",
    notes: "",
  });

  const [progressForm, setProgressForm] = useState({
    assignment: "",
    progress_percentage: 0,
    work_description: "",
    hours_worked: "",
  });

  const loadData = async () => {
    setLoading(true);
    setError("");

    const requests = [
      api.get("/tasks/"),
      api.get("/tasks/assignments/"),
      api.get("/tasks/progress/"),
      api.get("/projects/"),
      api.get("/projects/sites/"),
      api.get("/employees/"),
    ];

    const responses = await Promise.allSettled(requests);

    const setters = [
      setTasks,
      setAssignments,
      setProgress,
      setProjects,
      setSites,
      setEmployees,
    ];

    const labels = [
      "Tasks",
      "Assignments",
      "Progress reports",
      "Projects",
      "Construction sites",
      "Employees",
    ];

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
        `Could not load: ${failed.join(", ")}. Check that these API endpoints are registered and accessible.`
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

  const createTask = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const payload = {
        ...taskForm,
        site: taskForm.site || null,
        estimated_hours: taskForm.estimated_hours || 0,
      };

      await api.post("/tasks/", payload);
      setTaskForm({
        project: "",
        site: "",
        title: "",
        description: "",
        priority: "MEDIUM",
        status: "PENDING",
        start_date: "",
        due_date: "",
        estimated_hours: "",
      });
      setShowTaskForm(false);
      notifySuccess("Task created successfully.");
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const updateTaskStatus = async (task, status) => {
    try {
      await api.patch(`/tasks/${task.id}/`, { status });
      notifySuccess("Task status updated.");
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const deleteTask = async (task) => {
    if (!window.confirm(`Delete task "${task.title}"?`)) return;

    try {
      await api.delete(`/tasks/${task.id}/`);
      notifySuccess("Task deleted.");
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const createAssignment = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      await api.post("/tasks/assignments/", {
        ...assignmentForm,
        employee: Number(assignmentForm.employee),
        task: Number(assignmentForm.task),
      });

      setAssignmentForm({ task: "", employee: "", notes: "" });
      setShowAssignmentForm(false);
      notifySuccess("Employee assigned successfully.");
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const deactivateAssignment = async (assignment) => {
    if (!window.confirm("Deactivate this employee's task assignment?")) return;

    try {
      await api.patch(`/tasks/assignments/${assignment.id}/`, {
        is_active: false,
      });
      notifySuccess("Assignment deactivated.");
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const submitProgress = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      await api.post("/tasks/progress/", {
        ...progressForm,
        assignment: Number(progressForm.assignment),
        progress_percentage: Number(progressForm.progress_percentage),
        hours_worked: Number(progressForm.hours_worked),
      });

      setProgressForm({
        assignment: "",
        progress_percentage: 0,
        work_description: "",
        hours_worked: "",
      });
      setShowProgressForm(false);
      notifySuccess("Work progress submitted successfully.");
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const reviewProgress = async (record, status) => {
    const review_notes = window.prompt(
      `Optional review notes for this ${status.toLowerCase()} report:`
    );

    if (review_notes === null) return;

    try {
      await api.patch(`/tasks/progress/${record.id}/review/`, {
        review_status: status,
        review_notes,
      });

      notifySuccess(`Progress report ${status.toLowerCase()}.`);
      await loadData();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const getEmployeeName = (employee) => {
    if (!employee) return "Employee";
    return (
      employee.full_name ||
      `${employee.first_name || ""} ${employee.last_name || ""}`.trim() ||
      employee.username ||
      `Employee #${employee.id}`
    );
  };

  const getTaskName = (task) => {
    if (!task) return "Task";
    return task.title || task.task_title || `Task #${task.id}`;
  };

  const getTask = (id) => tasks.find((task) => task.id === id);

  const filteredTasks = tasks.filter((task) => {
    const value = `${task.title || ""} ${task.description || ""} ${
      task.status || ""
    }`.toLowerCase();
    return value.includes(search.toLowerCase());
  });

  const activeAssignments = assignments.filter(
    (item) => item.is_active !== false
  );

  const pendingProgress = progress.filter(
    (item) => item.review_status === "PENDING"
  );

  const completedTasks = tasks.filter(
    (task) => task.status === "COMPLETED"
  ).length;

  const statusColor = (status) => {
    const colors = {
      COMPLETED: "success",
      IN_PROGRESS: "primary",
      UNDER_REVIEW: "info",
      PENDING: "warning",
      CANCELLED: "danger",
      ON_HOLD: "secondary",
      APPROVED: "success",
      REJECTED: "danger",
    };
    return colors[status] || "secondary";
  };

  if (loading) {
    return (
      <div className="container-fluid py-4">
        <div className="text-center py-5">
          <div className="spinner-border text-primary" />
          <p className="mt-3 text-muted">Loading task management...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container-fluid py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h3 className="fw-bold mb-1">Task Management</h3>
          <p className="text-muted mb-0">
            Create tasks, assign employees and monitor work progress.
          </p>
        </div>

        <button
          className="btn btn-outline-primary"
          onClick={loadData}
          type="button"
        >
          <i className="bi bi-arrow-clockwise me-2" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="alert alert-danger alert-dismissible">
          {error}
          <button
            className="btn-close"
            onClick={() => setError("")}
            type="button"
          />
        </div>
      )}

      {success && (
        <div className="alert alert-success">{success}</div>
      )}

      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Total tasks</div>
              <h3 className="fw-bold mb-0">{tasks.length}</h3>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Completed tasks</div>
              <h3 className="fw-bold text-success mb-0">
                {completedTasks}
              </h3>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Active assignments</div>
              <h3 className="fw-bold text-primary mb-0">
                {activeAssignments.length}
              </h3>
            </div>
          </div>
        </div>

        <div className="col-md-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small">Pending reviews</div>
              <h3 className="fw-bold text-warning mb-0">
                {pendingProgress.length}
              </h3>
            </div>
          </div>
        </div>
      </div>

      <ul className="nav nav-tabs mb-4">
        <li className="nav-item">
          <button
            className={`nav-link ${tab === "tasks" ? "active" : ""}`}
            onClick={() => setTab("tasks")}
          >
            Tasks
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${tab === "assignments" ? "active" : ""}`}
            onClick={() => setTab("assignments")}
          >
            Assignments
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${tab === "progress" ? "active" : ""}`}
            onClick={() => setTab("progress")}
          >
            Work Progress
            {pendingProgress.length > 0 && (
              <span className="badge bg-warning text-dark ms-2">
                {pendingProgress.length}
              </span>
            )}
          </button>
        </li>
      </ul>

      {/* TASKS */}
      {tab === "tasks" && (
        <>
          <div className="d-flex flex-wrap justify-content-between gap-2 mb-3">
            <input
              className="form-control"
              style={{ maxWidth: 350 }}
              placeholder="Search tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <button
              className="btn btn-primary"
              onClick={() => setShowTaskForm(!showTaskForm)}
            >
              <i className="bi bi-plus-lg me-2" />
              Create Task
            </button>
          </div>

          {showTaskForm && (
            <div className="card border-0 shadow-sm mb-4">
              <div className="card-header bg-white fw-bold">
                Create New Task
              </div>
              <div className="card-body">
                <form onSubmit={createTask}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Task title *</label>
                      <input
                        className="form-control"
                        required
                        value={taskForm.title}
                        onChange={(e) =>
                          setTaskForm({ ...taskForm, title: e.target.value })
                        }
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Project *</label>
                      <select
                        className="form-select"
                        required
                        value={taskForm.project}
                        onChange={(e) =>
                          setTaskForm({ ...taskForm, project: e.target.value })
                        }
                      >
                        <option value="">Select project</option>
                        {projects.map((project) => (
                          <option key={project.id} value={project.id}>
                            {project.name || project.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Construction site</label>
                      <select
                        className="form-select"
                        value={taskForm.site}
                        onChange={(e) =>
                          setTaskForm({ ...taskForm, site: e.target.value })
                        }
                      >
                        <option value="">No specific site</option>
                        {sites.map((site) => (
                          <option key={site.id} value={site.id}>
                            {site.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-3">
                      <label className="form-label">Priority</label>
                      <select
                        className="form-select"
                        value={taskForm.priority}
                        onChange={(e) =>
                          setTaskForm({ ...taskForm, priority: e.target.value })
                        }
                      >
                        {PRIORITIES.map((value) => (
                          <option key={value} value={value}>
                            {value}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-3">
                      <label className="form-label">Initial status</label>
                      <select
                        className="form-select"
                        value={taskForm.status}
                        onChange={(e) =>
                          setTaskForm({ ...taskForm, status: e.target.value })
                        }
                      >
                        {STATUSES.map((value) => (
                          <option key={value} value={value}>
                            {value.replaceAll("_", " ")}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">Start date</label>
                      <input
                        type="date"
                        className="form-control"
                        value={taskForm.start_date}
                        onChange={(e) =>
                          setTaskForm({ ...taskForm, start_date: e.target.value })
                        }
                      />
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">Due date</label>
                      <input
                        type="date"
                        className="form-control"
                        value={taskForm.due_date}
                        onChange={(e) =>
                          setTaskForm({ ...taskForm, due_date: e.target.value })
                        }
                      />
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">Estimated hours</label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        className="form-control"
                        value={taskForm.estimated_hours}
                        onChange={(e) =>
                          setTaskForm({
                            ...taskForm,
                            estimated_hours: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="col-12">
                      <label className="form-label">Description</label>
                      <textarea
                        className="form-control"
                        rows="3"
                        value={taskForm.description}
                        onChange={(e) =>
                          setTaskForm({
                            ...taskForm,
                            description: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="mt-3 d-flex gap-2">
                    <button
                      className="btn btn-primary"
                      disabled={saving}
                      type="submit"
                    >
                      {saving ? "Saving..." : "Save Task"}
                    </button>
                    <button
                      className="btn btn-light"
                      type="button"
                      onClick={() => setShowTaskForm(false)}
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
                    <th>Task</th>
                    <th>Project</th>
                    <th>Priority</th>
                    <th>Due date</th>
                    <th>Status</th>
                    <th>Update status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTasks.map((task) => (
                    <tr key={task.id}>
                      <td>
                        <div className="fw-semibold">{task.title}</div>
                        <small className="text-muted">
                          {task.description || "No description"}
                        </small>
                      </td>
                      <td>
                        {task.project_name ||
                          projects.find((p) => p.id === task.project)?.name ||
                          `Project #${task.project}`}
                      </td>
                      <td>
                        <span className="badge bg-light text-dark">
                          {task.priority}
                        </span>
                      </td>
                      <td>{task.due_date || "Not set"}</td>
                      <td>
                        <span
                          className={`badge bg-${statusColor(task.status)}`}
                        >
                          {task.status?.replaceAll("_", " ")}
                        </span>
                      </td>
                      <td>
                        <select
                          className="form-select form-select-sm"
                          value={task.status}
                          onChange={(e) =>
                            updateTaskStatus(task, e.target.value)
                          }
                        >
                          {STATUSES.map((value) => (
                            <option key={value} value={value}>
                              {value.replaceAll("_", " ")}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <button
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => deleteTask(task)}
                          title="Delete task"
                        >
                          <i className="bi bi-trash" />
                        </button>
                      </td>
                    </tr>
                  ))}

                  {filteredTasks.length === 0 && (
                    <tr>
                      <td colSpan="7" className="text-center py-4 text-muted">
                        No tasks found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ASSIGNMENTS */}
      {tab === "assignments" && (
        <>
          <div className="d-flex justify-content-end mb-3">
            <button
              className="btn btn-primary"
              onClick={() => setShowAssignmentForm(!showAssignmentForm)}
            >
              <i className="bi bi-person-plus me-2" />
              Assign Employee
            </button>
          </div>

          {showAssignmentForm && (
            <div className="card border-0 shadow-sm mb-4">
              <div className="card-header bg-white fw-bold">
                Assign Task to Employee
              </div>
              <div className="card-body">
                <form onSubmit={createAssignment}>
                  <div className="row g-3">
                    <div className="col-md-5">
                      <label className="form-label">Task *</label>
                      <select
                        className="form-select"
                        required
                        value={assignmentForm.task}
                        onChange={(e) =>
                          setAssignmentForm({
                            ...assignmentForm,
                            task: e.target.value,
                          })
                        }
                      >
                        <option value="">Select task</option>
                        {tasks.map((task) => (
                          <option key={task.id} value={task.id}>
                            {task.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-5">
                      <label className="form-label">Employee *</label>
                      <select
                        className="form-select"
                        required
                        value={assignmentForm.employee}
                        onChange={(e) =>
                          setAssignmentForm({
                            ...assignmentForm,
                            employee: e.target.value,
                          })
                        }
                      >
                        <option value="">Select employee</option>
                        {employees.map((employee) => (
                          <option key={employee.id} value={employee.id}>
                            {getEmployeeName(employee)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-2">
                      <label className="form-label">Notes</label>
                      <input
                        className="form-control"
                        value={assignmentForm.notes}
                        onChange={(e) =>
                          setAssignmentForm({
                            ...assignmentForm,
                            notes: e.target.value,
                          })
                        }
                        placeholder="Optional"
                      />
                    </div>
                  </div>

                  <div className="mt-3 d-flex gap-2">
                    <button
                      className="btn btn-primary"
                      disabled={saving}
                      type="submit"
                    >
                      {saving ? "Assigning..." : "Assign Employee"}
                    </button>
                    <button
                      className="btn btn-light"
                      type="button"
                      onClick={() => setShowAssignmentForm(false)}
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
                    <th>Task</th>
                    <th>Employee</th>
                    <th>Assigned on</th>
                    <th>Notes</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {assignments.map((item) => (
                    <tr key={item.id}>
                      <td>
                        {item.task_title ||
                          getTaskName(getTask(item.task))}
                      </td>
                      <td>
                        {item.employee_name ||
                          getEmployeeName(
                            employees.find((e) => e.id === item.employee)
                          )}
                      </td>
                      <td>
                        {item.assigned_at
                          ? new Date(item.assigned_at).toLocaleDateString()
                          : "—"}
                      </td>
                      <td>{item.notes || "—"}</td>
                      <td>
                        <span
                          className={`badge ${
                            item.is_active
                              ? "bg-success"
                              : "bg-secondary"
                          }`}
                        >
                          {item.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        {item.is_active && (
                          <button
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => deactivateAssignment(item)}
                          >
                            Deactivate
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}

                  {assignments.length === 0 && (
                    <tr>
                      <td colSpan="6" className="text-center py-4 text-muted">
                        No task assignments found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* WORK PROGRESS */}
      {tab === "progress" && (
        <>
          <div className="d-flex justify-content-end mb-3">
            <button
              className="btn btn-primary"
              onClick={() => setShowProgressForm(!showProgressForm)}
            >
              <i className="bi bi-clipboard-check me-2" />
              Submit Work Progress
            </button>
          </div>

          {showProgressForm && (
            <div className="card border-0 shadow-sm mb-4">
              <div className="card-header bg-white fw-bold">
                Submit Work Progress
              </div>
              <div className="card-body">
                <form onSubmit={submitProgress}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Your assignment *</label>
                      <select
                        className="form-select"
                        required
                        value={progressForm.assignment}
                        onChange={(e) =>
                          setProgressForm({
                            ...progressForm,
                            assignment: e.target.value,
                          })
                        }
                      >
                        <option value="">Select assignment</option>
                        {activeAssignments.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.task_title ||
                              getTaskName(getTask(item.task))}{" "}
                            —{" "}
                            {item.employee_name ||
                              getEmployeeName(
                                employees.find((e) => e.id === item.employee)
                              )}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-3">
                      <label className="form-label">Progress (%) *</label>
                      <input
                        type="number"
                        className="form-control"
                        min="0"
                        max="100"
                        required
                        value={progressForm.progress_percentage}
                        onChange={(e) =>
                          setProgressForm({
                            ...progressForm,
                            progress_percentage: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="col-md-3">
                      <label className="form-label">Hours worked *</label>
                      <input
                        type="number"
                        className="form-control"
                        min="0"
                        step="0.5"
                        required
                        value={progressForm.hours_worked}
                        onChange={(e) =>
                          setProgressForm({
                            ...progressForm,
                            hours_worked: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="col-12">
                      <label className="form-label">Work description *</label>
                      <textarea
                        className="form-control"
                        rows="3"
                        required
                        value={progressForm.work_description}
                        onChange={(e) =>
                          setProgressForm({
                            ...progressForm,
                            work_description: e.target.value,
                          })
                        }
                        placeholder="Describe the work completed..."
                      />
                    </div>
                  </div>

                  <div className="mt-3 d-flex gap-2">
                    <button
                      className="btn btn-primary"
                      disabled={saving}
                      type="submit"
                    >
                      {saving ? "Submitting..." : "Submit Progress"}
                    </button>
                    <button
                      className="btn btn-light"
                      type="button"
                      onClick={() => setShowProgressForm(false)}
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
                    <th>Task</th>
                    <th>Employee</th>
                    <th>Progress</th>
                    <th>Hours</th>
                    <th>Description</th>
                    <th>Review status</th>
                    <th>Review action</th>
                  </tr>
                </thead>
                <tbody>
                  {progress.map((record) => (
                    <tr key={record.id}>
                      <td>
                        {record.task_title ||
                          getTaskName(
                            getTask(
                              assignments.find(
                                (a) => a.id === record.assignment
                              )?.task
                            )
                          )}
                      </td>
                      <td>{record.employee_name || "—"}</td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <div
                            className="progress flex-grow-1"
                            style={{ height: 8, minWidth: 65 }}
                          >
                            <div
                              className="progress-bar"
                              role="progressbar"
                              style={{
                                width: `${record.progress_percentage}%`,
                              }}
                            />
                          </div>
                          <small>{record.progress_percentage}%</small>
                        </div>
                      </td>
                      <td>{record.hours_worked}</td>
                      <td style={{ minWidth: 180 }}>
                        {record.work_description}
                      </td>
                      <td>
                        <span
                          className={`badge bg-${statusColor(
                            record.review_status
                          )}`}
                        >
                          {record.review_status}
                        </span>
                      </td>
                      <td>
                        {record.review_status === "PENDING" && (
                          <div className="d-flex gap-1">
                            <button
                              className="btn btn-sm btn-success"
                              onClick={() =>
                                reviewProgress(record, "APPROVED")
                              }
                            >
                              Approve
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              onClick={() =>
                                reviewProgress(record, "REJECTED")
                              }
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}

                  {progress.length === 0 && (
                    <tr>
                      <td colSpan="7" className="text-center py-4 text-muted">
                        No work progress reports found.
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