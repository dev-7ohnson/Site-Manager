
import { useEffect, useState } from "react";
import {
  FaBuilding,
  FaPlus,
  FaSearch,
  FaEye,
  FaEdit,
  FaUsers,
  FaArrowLeft,
  FaSave,
  FaTimes,
  FaSync,
} from "react-icons/fa";

import api from "../api/axios";

const emptyForm = {
  name: "",
  registration_number: "",
  email: "",
  phone: "",
  address: "",
};

function getErrorMessage(error) {
  const data = error.response?.data;

  if (!data) return "Unable to connect to the server.";

  if (typeof data.detail === "string") return data.detail;

  if (typeof data === "object") {
    return Object.entries(data)
      .map(([field, messages]) => {
        const message = Array.isArray(messages)
          ? messages.join(", ")
          : String(messages);

        return `${field}: ${message}`;
      })
      .join(" | ");
  }

  return "An unexpected error occurred.";
}

function getResults(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

export default function Companies() {
  const [companies, setCompanies] = useState([]);
  const [members, setMembers] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState(null);

  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showMembers, setShowMembers] = useState(false);

  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadCompanies = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/companies/");
      setCompanies(getResults(response.data));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompanies();
  }, []);

  const openCreateForm = () => {
    setForm(emptyForm);
    setSelectedCompany(null);
    setCreating(true);
    setEditing(false);
    setShowForm(true);
    setShowMembers(false);
    setError("");
    setSuccess("");
  };

  const openEditForm = (company) => {
    setForm({
      name: company.name || "",
      registration_number: company.registration_number || "",
      email: company.email || "",
      phone: company.phone || "",
      address: company.address || "",
    });

    setSelectedCompany(company);
    setCreating(false);
    setEditing(true);
    setShowForm(true);
    setShowMembers(false);
    setError("");
    setSuccess("");
  };

  const openDetails = (company) => {
    setSelectedCompany(company);
    setShowForm(false);
    setShowMembers(false);
    setError("");
    setSuccess("");
  };

  const openMembers = async (company) => {
    setSelectedCompany(company);
    setShowMembers(true);
    setShowForm(false);
    setError("");
    setMembers([]);

    try {
      const response = await api.get(
        `/companies/${company.id}/members/`
      );

      setMembers(getResults(response.data));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      if (creating) {
        await api.post("/companies/create/", form);
        setSuccess("Company registered successfully.");
      } else if (editing && selectedCompany) {
        await api.patch(
          `/companies/${selectedCompany.id}/`,
          form
        );
        setSuccess("Company details updated successfully.");
      }

      setShowForm(false);
      setCreating(false);
      setEditing(false);

      await loadCompanies();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const filteredCompanies = companies.filter((company) => {
    const query = search.toLowerCase();

    return (
      company.name?.toLowerCase().includes(query) ||
      company.registration_number?.toLowerCase().includes(query) ||
      company.email?.toLowerCase().includes(query)
    );
  });

  const closeDetails = () => {
    setSelectedCompany(null);
    setShowMembers(false);
    setShowForm(false);
    setCreating(false);
    setEditing(false);
    setError("");
    setSuccess("");
  };

  return (
    <div>
      <div className="page-heading">
        <div>
          <h3>Company Management</h3>
          <p>Register and manage your construction companies.</p>
        </div>

        {!selectedCompany && (
          <button
            className="btn btn-primary"
            onClick={openCreateForm}
          >
            <FaPlus className="me-2" />
            Add Company
          </button>
        )}
      </div>

      {error && (
        <div className="alert alert-danger d-flex justify-content-between">
          <span>{error}</span>
          <button
            className="btn-close"
            onClick={() => setError("")}
          />
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          {success}
        </div>
      )}

      {showForm ? (
        <div className="content-card">
          <div className="d-flex justify-content-between align-items-center mb-4">
            <h5 className="mb-0">
              {creating ? "Register New Company" : "Edit Company Details"}
            </h5>

            <button
              className="btn btn-light"
              onClick={closeDetails}
            >
              <FaTimes />
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label">Company Name</label>
                <input
                  className="form-control"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">
                  Registration Number
                </label>
                <input
                  className="form-control"
                  name="registration_number"
                  value={form.registration_number}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">Email Address</label>
                <input
                  type="email"
                  className="form-control"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">Phone Number</label>
                <input
                  className="form-control"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="col-12">
                <label className="form-label">Company Address</label>
                <textarea
                  className="form-control"
                  name="address"
                  rows="3"
                  value={form.address}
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
                <FaSave className="me-2" />
                {saving
                  ? "Saving..."
                  : creating
                    ? "Register Company"
                    : "Save Changes"}
              </button>

              <button
                type="button"
                className="btn btn-light"
                onClick={closeDetails}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      ) : selectedCompany ? (
        <div className="content-card">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
            <button
              className="btn btn-light"
              onClick={closeDetails}
            >
              <FaArrowLeft className="me-2" />
              Back to Companies
            </button>

            <div className="d-flex gap-2">
              <button
                className="btn btn-outline-primary"
                onClick={() => openMembers(selectedCompany)}
              >
                <FaUsers className="me-2" />
                Members
              </button>

              <button
                className="btn btn-primary"
                onClick={() => openEditForm(selectedCompany)}
              >
                <FaEdit className="me-2" />
                Edit
              </button>
            </div>
          </div>

          <div className="company-profile">
            <div className="company-profile-icon">
              <FaBuilding />
            </div>

            <div>
              <h4>{selectedCompany.name}</h4>
              <p className="text-muted mb-0">
                Company ID: {selectedCompany.id}
              </p>
            </div>
          </div>

          <hr />

          <div className="row g-4">
            <div className="col-md-6">
              <label className="detail-label">Registration Number</label>
              <p>{selectedCompany.registration_number || "—"}</p>
            </div>

            <div className="col-md-6">
              <label className="detail-label">Email Address</label>
              <p>{selectedCompany.email || "—"}</p>
            </div>

            <div className="col-md-6">
              <label className="detail-label">Phone Number</label>
              <p>{selectedCompany.phone || "—"}</p>
            </div>

            <div className="col-md-6">
              <label className="detail-label">Date Registered</label>
              <p>
                {selectedCompany.created_at
                  ? new Date(selectedCompany.created_at).toLocaleDateString()
                  : "—"}
              </p>
            </div>

            <div className="col-12">
              <label className="detail-label">Address</label>
              <p>{selectedCompany.address || "—"}</p>
            </div>
          </div>

          {showMembers && (
            <div className="mt-4">
              <hr />
              <h5 className="mb-3">Company Members</h5>

              {members.length === 0 ? (
                <p className="text-muted">
                  No members found, or the member list is empty.
                </p>
              ) : (
                <div className="table-responsive">
                  <table className="table align-middle">
                    <thead>
                      <tr>
                        <th>Username</th>
                        <th>Full Name</th>
                        <th>Email</th>
                        <th>Role</th>
                      </tr>
                    </thead>

                    <tbody>
                      {members.map((member) => (
                        <tr key={member.id}>
                          <td>{member.username}</td>
                          <td>
                            {`${member.first_name || ""} ${member.last_name || ""}`.trim() || "—"}
                          </td>
                          <td>{member.email || "—"}</td>
                          <td>
                            <span className="badge text-bg-light">
                              {member.role}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="content-card">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
            <div>
              <h5 className="mb-1">Registered Companies</h5>
              <small className="text-muted">
                {companies.length} companies available
              </small>
            </div>

            <div className="d-flex gap-2">
              <div className="input-group company-search">
                <span className="input-group-text">
                  <FaSearch />
                </span>
                <input
                  className="form-control"
                  placeholder="Search companies..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <button
                className="btn btn-light"
                onClick={loadCompanies}
                title="Refresh"
              >
                <FaSync />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" />
              <p className="text-muted mt-2">Loading companies...</p>
            </div>
          ) : filteredCompanies.length === 0 ? (
            <div className="empty-state">
              <FaBuilding />
              <h5>No companies found</h5>
              <p>
                Register your first company to get started.
              </p>
              <button
                className="btn btn-primary"
                onClick={openCreateForm}
              >
                <FaPlus className="me-2" />
                Add Company
              </button>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle company-table">
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Registration No.</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredCompanies.map((company) => (
                    <tr key={company.id}>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <div className="company-small-icon">
                            <FaBuilding />
                          </div>
                          <strong>{company.name}</strong>
                        </div>
                      </td>

                      <td>{company.registration_number}</td>
                      <td>{company.email}</td>
                      <td>{company.phone}</td>

                      <td>
                        <div className="d-flex gap-2">
                          <button
                            className="btn btn-sm btn-outline-primary"
                            title="View details"
                            onClick={() => openDetails(company)}
                          >
                            <FaEye />
                          </button>

                          <button
                            className="btn btn-sm btn-outline-secondary"
                            title="Edit company"
                            onClick={() => openEditForm(company)}
                          >
                            <FaEdit />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
