
import { useEffect, useState } from "react";
import api from "../api/axios";

const STATUSES = [
  { value: "PLANNING", label: "Planning" },
  { value: "ONGOING", label: "Ongoing" },
  { value: "ON_HOLD", label: "On Hold" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const emptyForm = {
  company: "",
  name: "",
  project_code: "",
  description: "",
  location: "",
  start_date: "",
  expected_completion_date: "",
  actual_completion_date: "",
  budget: "",
  project_manager: "",
  status: "PLANNING",
};

function getResults(data) {
  if (Array.isArray(data)) return data;
  return data?.results || [];
}

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString();
}

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [members, setMembers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    loadInitialData();
  }, []);

  async function loadInitialData() {
    setLoading(true);
    setError("");

    try {
      const [projectResponse, companyResponse] = await Promise.all([
        api.get("/projects/"),
        api.get("/companies/"),
      ]);

      setProjects(getResults(projectResponse.data));
      setCompanies(getResults(companyResponse.data));
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to load projects. Please refresh and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadMembers(companyId) {
    if (!companyId) {
      setMembers([]);
      return;
    }

    try {
      const response = await api.get(`/companies/${companyId}/members/`);
      setMembers(getResults(response.data));
    } catch (err) {
      setMembers([]);
      setError(
        err.response?.data?.detail ||
        "Could not load members for the selected company."
      );
    }
  }

  function handleChange(e) {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "company" ? { project_manager: "" } : {}),
    }));

    if (name === "company") {
      loadMembers(value);
    }
  }

  function openCreateForm() {
    setEditing(false);
    setSelectedProject(null);
    setForm(emptyForm);
    setMembers([]);
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  async function openEditForm(project) {
    setEditing(true);
    setSelectedProject(project);
    setError("");
    setSuccess("");

    const companyId = project.company;

    setForm({
      company: companyId || "",
      name: project.name || "",
      project_code: project.project_code || "",
      description: project.description || "",
      location: project.location || "",
      start_date: project.start_date || "",
      expected_completion_date: project.expected_completion_date || "",
      actual_completion_date: project.actual_completion_date || "",
      budget: project.budget ?? "",
      project_manager: project.project_manager || "",
      status: project.status || "PLANNING",
    });

    setShowForm(true);

    if (companyId) {
      try {
        const response = await api.get(
          `/companies/${companyId}/members/`
        );
        setMembers(getResults(response.data));
      } catch {
        setMembers([]);
      }
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      ...form,
      company: Number(form.company),
      budget: form.budget === "" ? null : form.budget,
      project_manager: form.project_manager
        ? Number(form.project_manager)
        : null,
      actual_completion_date: form.actual_completion_date || null,
    };

    try {
      if (editing && selectedProject) {
        await api.patch(`/projects/${selectedProject.id}/`, payload);
        setSuccess("Project updated successfully.");
      } else {
        await api.post("/projects/", payload);
        setSuccess("Project created successfully.");
      }

      setShowForm(false);
      setSelectedProject(null);
      await loadInitialData();
    } catch (err) {
      const data = err.response?.data;

      if (data && typeof data === "object") {
        const messages = Object.entries(data).map(([field, value]) => {
          const message = Array.isArray(value)
            ? value.join(", ")
            : typeof value === "object"
              ? JSON.stringify(value)
              : value;

          return `${field}: ${message}`;
        });

        setError(messages.join(" | "));
      } else {
        setError("Unable to save the project. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function viewProject(project) {
    setError("");

    try {
      const response = await api.get(`/projects/${project.id}/`);
      setSelectedProject(response.data);
      setShowForm(false);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to load project details."
      );
    }
  }

  async function deleteProject(project) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${project.name}"?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await api.delete(`/projects/${project.id}/`);
      setSuccess("Project deleted successfully.");
      setSelectedProject(null);
      await loadInitialData();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to delete this project. Check your permissions."
      );
    }
  }

  const filteredProjects = projects.filter((project) => {
    const term = search.toLowerCase();

    return (
      project.name?.toLowerCase().includes(term) ||
      project.project_code?.toLowerCase().includes(term) ||
      project.location?.toLowerCase().includes(term) ||
      project.company_name?.toLowerCase().includes(term)
    );
  });

  function statusBadge(status) {
    const colors = {
      PLANNING: "secondary",
      ONGOING: "success",
      ON_HOLD: "warning",
      COMPLETED: "primary",
      CANCELLED: "danger",
    };

    return (
      <span className={`badge text-bg-${colors[status] || "secondary"}`}>
        {status?.replaceAll("_", " ") || "UNKNOWN"}
      </span>
    );
  }

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" />
        <p className="mt-2">Loading projects...</p>
      </div>
    );
  }

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h3 className="fw-bold mb-1">Project Management</h3>
          <p className="text-muted mb-0">
            Manage construction projects across your companies.
          </p>
        </div>

        <button className="btn btn-primary" onClick={openCreateForm}>
          <i className="bi bi-plus-lg me-2" />
          Add New Project
        </button>
      </div>

      {error && (
        <div className="alert alert-danger alert-dismissible">
          {error}
          <button
            className="btn-close"
            onClick={() => setError("")}
          />
        </div>
      )}

      {success && (
        <div className="alert alert-success alert-dismissible">
          {success}
          <button
            className="btn-close"
            onClick={() => setSuccess("")}
          />
        </div>
      )}

      {showForm ? (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-3">
            <h5 className="mb-0 fw-bold">
              {editing ? "Update Project" : "Register New Project"}
            </h5>
          </div>

          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label">Company *</label>
                  <select
                    className="form-select"
                    name="company"
                    value={form.company}
                    onChange={handleChange}
                    required
                    disabled={editing}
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
                  <label className="form-label">Project Name *</label>
                  <input
                    className="form-control"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Project Code *</label>
                  <input
                    className="form-control"
                    name="project_code"
                    value={form.project_code}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Location *</label>
                  <input
                    className="form-control"
                    name="location"
                    value={form.location}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-12">
                  <label className="form-label">Description</label>
                  <textarea
                    className="form-control"
                    rows="3"
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Project Manager</label>
                  <select
                    className="form-select"
                    name="project_manager"
                    value={form.project_manager}
                    onChange={handleChange}
                    disabled={!form.company}
                  >
                    <option value="">Select project manager</option>
                    {members.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.first_name || member.username}{" "}
                        {member.last_name || ""}
                        {" — "}
                        {member.role}
                      </option>
                    ))}
                  </select>
                  <small className="text-muted">
                    Select a member of the chosen company.
                  </small>
                </div>

                <div className="col-md-6">
                  <label className="form-label">Project Status *</label>
                  <select
                    className="form-select"
                    name="status"
                    value={form.status}
                    onChange={handleChange}
                    required
                  >
                    {STATUSES.map((status) => (
                      <option key={status.value} value={status.value}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-4">
                  <label className="form-label">Start Date *</label>
                  <input
                    type="date"
                    className="form-control"
                    name="start_date"
                    value={form.start_date}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label">
                    Expected Completion *
                  </label>
                  <input
                    type="date"
                    className="form-control"
                    name="expected_completion_date"
                    value={form.expected_completion_date}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label">
                    Actual Completion Date
                  </label>
                  <input
                    type="date"
                    className="form-control"
                    name="actual_completion_date"
                    value={form.actual_completion_date}
                    onChange={handleChange}
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Project Budget *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    name="budget"
                    value={form.budget}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="d-flex gap-2 mt-4">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                >
                  {saving ? "Saving..." : editing ? "Update Project" : "Create Project"}
                </button>

                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : selectedProject ? (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white d-flex justify-content-between align-items-center py-3">
            <h5 className="mb-0 fw-bold">Project Details</h5>
            <button
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setSelectedProject(null)}
            >
              Back to Projects
            </button>
          </div>

          <div className="card-body">
            <div className="d-flex flex-wrap justify-content-between gap-3 mb-4">
              <div>
                <h4 className="fw-bold">{selectedProject.name}</h4>
                <p className="text-muted mb-1">
                  Code: {selectedProject.project_code}
                </p>
                {statusBadge(selectedProject.status)}
              </div>

              <div className="d-flex gap-2 align-items-start">
                <button
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => openEditForm(selectedProject)}
                >
                  Edit Project
                </button>
                <button
                  className="btn btn-outline-danger btn-sm"
                  onClick={() => deleteProject(selectedProject)}
                >
                  Delete
                </button>
              </div>
            </div>

            <div className="row g-4">
              <div className="col-md-6">
                <small className="text-muted">Company</small>
                <p className="fw-semibold">
                  {selectedProject.company_name || "—"}
                </p>
              </div>

              <div className="col-md-6">
                <small className="text-muted">Location</small>
                <p className="fw-semibold">
                  {selectedProject.location || "—"}
                </p>
              </div>

              <div className="col-md-6">
                <small className="text-muted">Project Manager</small>
                <p className="fw-semibold">
                  {selectedProject.project_manager_name || "Not assigned"}
                </p>
              </div>

              <div className="col-md-6">
                <small className="text-muted">Budget</small>
                <p className="fw-semibold">
                  {selectedProject.budget ?? "—"}
                </p>
              </div>

              <div className="col-md-4">
                <small className="text-muted">Start Date</small>
                <p className="fw-semibold">
                  {formatDate(selectedProject.start_date)}
                </p>
              </div>

              <div className="col-md-4">
                <small className="text-muted">Expected Completion</small>
                <p className="fw-semibold">
                  {formatDate(selectedProject.expected_completion_date)}
                </p>
              </div>

              <div className="col-md-4">
                <small className="text-muted">Actual Completion</small>
                <p className="fw-semibold">
                  {formatDate(selectedProject.actual_completion_date)}
                </p>
              </div>

              <div className="col-12">
                <small className="text-muted">Description</small>
                <p>{selectedProject.description || "No description provided."}</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="row g-3 mb-4">
            <div className="col-md-4">
              <div className="card border-0 shadow-sm">
                <div className="card-body">
                  <small className="text-muted">Total Projects</small>
                  <h3 className="fw-bold mb-0">{projects.length}</h3>
                </div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card border-0 shadow-sm">
                <div className="card-body">
                  <small className="text-muted">Ongoing Projects</small>
                  <h3 className="fw-bold mb-0">
                    {projects.filter((p) => p.status === "ONGOING").length}
                  </h3>
                </div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card border-0 shadow-sm">
                <div className="card-body">
                  <small className="text-muted">Completed Projects</small>
                  <h3 className="fw-bold mb-0">
                    {projects.filter((p) => p.status === "COMPLETED").length}
                  </h3>
                </div>
              </div>
            </div>
          </div>

          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <div className="row align-items-center mb-3">
                <div className="col-md-6">
                  <h5 className="fw-bold mb-0">All Projects</h5>
                </div>
                <div className="col-md-6 mt-3 mt-md-0">
                  <input
                    className="form-control"
                    placeholder="Search projects..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>Project</th>
                      <th>Company</th>
                      <th>Location</th>
                      <th>Start Date</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredProjects.map((project) => (
                      <tr key={project.id}>
                        <td>
                          <div className="fw-semibold">{project.name}</div>
                          <small className="text-muted">
                            {project.project_code}
                          </small>
                        </td>
                        <td>{project.company_name || "—"}</td>
                        <td>{project.location || "—"}</td>
                        <td>{formatDate(project.start_date)}</td>
                        <td>{statusBadge(project.status)}</td>
                        <td>
                          <div className="d-flex gap-1">
                            <button
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => viewProject(project)}
                              title="View"
                            >
                              View
                            </button>
                            <button
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => openEditForm(project)}
                              title="Edit"
                            >
                              Edit
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => deleteProject(project)}
                              title="Delete"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {filteredProjects.length === 0 && (
                      <tr>
                        <td colSpan="6" className="text-center py-5 text-muted">
                          No projects found. Create your first project.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
