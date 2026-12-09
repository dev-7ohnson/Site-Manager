
import { useEffect, useState } from "react";
import api from "../api/axios";

const STATUSES = [
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
  { value: "COMPLETED", label: "Completed" },
];

const emptyForm = {
  project: "",
  name: "",
  site_code: "",
  address: "",
  site_manager: "",
  status: "ACTIVE",
};

function getResults(data) {
  if (Array.isArray(data)) return data;
  return data?.results || [];
}

function getCompanyId(project) {
  if (!project) return "";
  return typeof project.company === "object"
    ? project.company?.id || ""
    : project.company || "";
}

export default function ConstructionSites() {
  const [sites, setSites] = useState([]);
  const [projects, setProjects] = useState([]);
  const [members, setMembers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [selectedSite, setSelectedSite] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(emptyForm);

  useEffect(() => {
    loadInitialData();
  }, []);

  async function loadInitialData() {
    setLoading(true);
    setError("");

    try {
      const [siteResponse, projectResponse] = await Promise.all([
        api.get("/projects/sites/"),
        api.get("/projects/"),
      ]);

      setSites(getResults(siteResponse.data));
      setProjects(getResults(projectResponse.data));
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to load construction sites. Please refresh and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadMembersForProject(projectId) {
    if (!projectId) {
      setMembers([]);
      return;
    }

    const project = projects.find(
      (item) => String(item.id) === String(projectId)
    );

    const companyId = getCompanyId(project);

    if (!companyId) {
      setMembers([]);
      setError(
        "Could not identify the company for this project. Please check the project API response."
      );
      return;
    }

    try {
      const response = await api.get(
        `/companies/${companyId}/members/`
      );
      setMembers(getResults(response.data));
    } catch (err) {
      setMembers([]);
      setError(
        err.response?.data?.detail ||
        "Unable to load company members."
      );
    }
  }

  function handleChange(e) {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "project" ? { site_manager: "" } : {}),
    }));

    if (name === "project") {
      loadMembersForProject(value);
    }
  }

  function openCreateForm() {
    setEditing(false);
    setSelectedSite(null);
    setForm(emptyForm);
    setMembers([]);
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  async function openEditForm(site) {
    setEditing(true);
    setSelectedSite(site);
    setError("");
    setSuccess("");

    setForm({
      project: site.project || "",
      name: site.name || "",
      site_code: site.site_code || "",
      address: site.address || "",
      site_manager: site.site_manager || "",
      status: site.status || "ACTIVE",
    });

    setShowForm(true);
    await loadMembersForProject(site.project);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      ...form,
      project: Number(form.project),
      site_manager: form.site_manager
        ? Number(form.site_manager)
        : null,
    };

    try {
      if (editing && selectedSite) {
        await api.patch(
          `/projects/sites/${selectedSite.id}/`,
          payload
        );
        setSuccess("Construction site updated successfully.");
      } else {
        await api.post("/projects/sites/", payload);
        setSuccess("Construction site registered successfully.");
      }

      setShowForm(false);
      setSelectedSite(null);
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
        setError("Unable to save the construction site.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function viewSite(site) {
    setError("");

    try {
      const response = await api.get(
        `/projects/sites/${site.id}/`
      );
      setSelectedSite(response.data);
      setShowForm(false);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to load construction site details."
      );
    }
  }

  async function deleteSite(site) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${site.name}"?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await api.delete(`/projects/sites/${site.id}/`);
      setSuccess("Construction site deleted successfully.");
      setSelectedSite(null);
      await loadInitialData();
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to delete this site. Check your permissions."
      );
    }
  }

  function statusBadge(status) {
    const colors = {
      ACTIVE: "success",
      INACTIVE: "secondary",
      COMPLETED: "primary",
    };

    return (
      <span className={`badge text-bg-${colors[status] || "secondary"}`}>
        {status || "UNKNOWN"}
      </span>
    );
  }

  const filteredSites = sites.filter((site) => {
    const term = search.toLowerCase();

    return (
      site.name?.toLowerCase().includes(term) ||
      site.site_code?.toLowerCase().includes(term) ||
      site.address?.toLowerCase().includes(term) ||
      site.project_name?.toLowerCase().includes(term)
    );
  });

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" />
        <p className="mt-2">Loading construction sites...</p>
      </div>
    );
  }

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Construction Sites</h3>
          <p className="text-muted mb-0">
            Register and manage sites under your construction projects.
          </p>
        </div>

        <button
          className="btn btn-primary"
          onClick={openCreateForm}
        >
          <i className="bi bi-plus-lg me-2" />
          Add Construction Site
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
            <h5 className="fw-bold mb-0">
              {editing ? "Update Construction Site" : "Register Construction Site"}
            </h5>
          </div>

          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label">Project *</label>
                  <select
                    className="form-select"
                    name="project"
                    value={form.project}
                    onChange={handleChange}
                    required
                    disabled={editing}
                  >
                    <option value="">Select project</option>
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name} ({project.project_code})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-6">
                  <label className="form-label">Site Name *</label>
                  <input
                    className="form-control"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="e.g. Nairobi Residential Site"
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Site Code *</label>
                  <input
                    className="form-control"
                    name="site_code"
                    value={form.site_code}
                    onChange={handleChange}
                    placeholder="e.g. SITE-001"
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Site Address *</label>
                  <input
                    className="form-control"
                    name="address"
                    value={form.address}
                    onChange={handleChange}
                    placeholder="Enter the physical site address"
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label">Site Manager</label>
                  <select
                    className="form-select"
                    name="site_manager"
                    value={form.site_manager}
                    onChange={handleChange}
                    disabled={!form.project}
                  >
                    <option value="">Select site manager (optional)</option>
                    {members.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.first_name || member.username}{" "}
                        {member.last_name || ""} — {member.role}
                      </option>
                    ))}
                  </select>
                  <small className="text-muted">
                    Only members of the project's company can be assigned.
                  </small>
                </div>

                <div className="col-md-6">
                  <label className="form-label">Site Status *</label>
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
              </div>

              <div className="d-flex gap-2 mt-4">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editing
                      ? "Update Site"
                      : "Register Site"}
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
      ) : selectedSite ? (
        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white d-flex justify-content-between align-items-center py-3">
            <h5 className="fw-bold mb-0">Construction Site Details</h5>
            <button
              className="btn btn-outline-secondary btn-sm"
              onClick={() => setSelectedSite(null)}
            >
              Back to Sites
            </button>
          </div>

          <div className="card-body">
            <div className="d-flex flex-wrap justify-content-between gap-3 mb-4">
              <div>
                <h4 className="fw-bold">{selectedSite.name}</h4>
                <p className="text-muted mb-2">
                  Site Code: {selectedSite.site_code}
                </p>
                {statusBadge(selectedSite.status)}
              </div>

              <div className="d-flex gap-2 align-items-start">
                <button
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => openEditForm(selectedSite)}
                >
                  Edit Site
                </button>
                <button
                  className="btn btn-outline-danger btn-sm"
                  onClick={() => deleteSite(selectedSite)}
                >
                  Delete Site
                </button>
              </div>
            </div>

            <div className="row g-4">
              <div className="col-md-6">
                <small className="text-muted">Project</small>
                <p className="fw-semibold">
                  {selectedSite.project_name || "—"}
                </p>
              </div>

              <div className="col-md-6">
                <small className="text-muted">Site Manager</small>
                <p className="fw-semibold">
                  {selectedSite.site_manager_name || "Not assigned"}
                </p>
              </div>

              <div className="col-md-6">
                <small className="text-muted">Address</small>
                <p className="fw-semibold">
                  {selectedSite.address || "—"}
                </p>
              </div>

              <div className="col-md-6">
                <small className="text-muted">Created</small>
                <p className="fw-semibold">
                  {selectedSite.created_at
                    ? new Date(selectedSite.created_at).toLocaleString()
                    : "—"}
                </p>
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
                  <small className="text-muted">Total Sites</small>
                  <h3 className="fw-bold mb-0">{sites.length}</h3>
                </div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card border-0 shadow-sm">
                <div className="card-body">
                  <small className="text-muted">Active Sites</small>
                  <h3 className="fw-bold mb-0">
                    {sites.filter((site) => site.status === "ACTIVE").length}
                  </h3>
                </div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card border-0 shadow-sm">
                <div className="card-body">
                  <small className="text-muted">Completed Sites</small>
                  <h3 className="fw-bold mb-0">
                    {sites.filter((site) => site.status === "COMPLETED").length}
                  </h3>
                </div>
              </div>
            </div>
          </div>

          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <div className="row align-items-center mb-3">
                <div className="col-md-6">
                  <h5 className="fw-bold mb-0">All Construction Sites</h5>
                </div>

                <div className="col-md-6 mt-3 mt-md-0">
                  <input
                    className="form-control"
                    placeholder="Search by site, code, address or project..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>Site</th>
                      <th>Project</th>
                      <th>Address</th>
                      <th>Site Manager</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredSites.map((site) => (
                      <tr key={site.id}>
                        <td>
                          <div className="fw-semibold">{site.name}</div>
                          <small className="text-muted">
                            {site.site_code}
                          </small>
                        </td>
                        <td>{site.project_name || "—"}</td>
                        <td>{site.address || "—"}</td>
                        <td>{site.site_manager_name || "Not assigned"}</td>
                        <td>{statusBadge(site.status)}</td>
                        <td>
                          <div className="d-flex gap-1">
                            <button
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => viewSite(site)}
                            >
                              View
                            </button>
                            <button
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => openEditForm(site)}
                            >
                              Edit
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => deleteSite(site)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {filteredSites.length === 0 && (
                      <tr>
                        <td colSpan="6" className="text-center text-muted py-5">
                          No construction sites found. Register your first site.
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
