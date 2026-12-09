
import { useEffect, useState } from "react";
import api from "../api/axios";

function getList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

function getErrorMessage(error) {
  const data = error.response?.data;

  if (!data) return "Something went wrong. Please try again.";
  if (typeof data === "string") return data;

  return Object.entries(data)
    .map(([field, messages]) => {
      const message = Array.isArray(messages)
        ? messages.join(", ")
        : String(messages);
      return `${field}: ${message}`;
    })
    .join(" | ");
}

export default function JobCategories() {
  const [categories, setCategories] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState({
    company: "",
    name: "",
    description: "",
  });

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [categoryResponse, companyResponse] = await Promise.all([
        api.get("/employees/categories/"),
        api.get("/companies/"),
      ]);

      setCategories(getList(categoryResponse.data));
      setCompanies(getList(companyResponse.data));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function resetForm() {
    setForm({
      company: "",
      name: "",
      description: "",
    });
    setEditingId(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!form.company || !form.name.trim()) {
      setError("Please select a company and enter a category name.");
      return;
    }

    const payload = {
      company: Number(form.company),
      name: form.name.trim(),
      description: form.description.trim(),
    };

    setSaving(true);

    try {
      if (editingId) {
        await api.patch(`/employees/categories/${editingId}/`, payload);
        setSuccess("Job category updated successfully.");
      } else {
        await api.post("/employees/categories/", payload);
        setSuccess("Job category created successfully.");
      }

      resetForm();
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  function handleEdit(category) {
    setEditingId(category.id);
    setForm({
      company:
        category.company?.id?.toString() ??
        category.company?.toString() ??
        "",
      name: category.name || "",
      description: category.description || "",
    });
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(category) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${category.name}"?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      await api.delete(`/employees/categories/${category.id}/`);
      setSuccess("Job category deleted successfully.");

      if (editingId === category.id) {
        resetForm();
      }

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  function getCompanyName(category) {
    const companyId =
      category.company?.id ?? category.company;

    const company = companies.find(
      (item) => String(item.id) === String(companyId)
    );

    return company?.name || category.company_name || "Company";
  }

  return (
    <div className="container-fluid py-3">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold mb-1">Job Categories</h2>
          <p className="text-muted mb-0">
            Manage the different types of workers in your companies.
          </p>
        </div>

        <span className="badge bg-primary fs-6 mt-2 mt-md-0">
          {categories.length} Categories
        </span>
      </div>

      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="alert alert-success" role="alert">
          {success}
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white py-3">
              <h5 className="mb-0 fw-bold">
                {editingId ? "Edit Job Category" : "Add Job Category"}
              </h5>
            </div>

            <div className="card-body">
              <form onSubmit={handleSubmit}>
                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Construction Company
                  </label>

                  <select
                    className="form-select"
                    name="company"
                    value={form.company}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Select company</option>
                    {companies.map((company) => (
                      <option key={company.id} value={company.id}>
                        {company.name}
                      </option>
                    ))}
                  </select>

                  {companies.length === 0 && !loading && (
                    <small className="text-danger">
                      No companies found. Create or join a company first.
                    </small>
                  )}
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Category Name
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="e.g. Mason"
                    required
                  />
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold">
                    Description
                  </label>
                  <textarea
                    className="form-control"
                    name="description"
                    value={form.description}
                    onChange={handleChange}
                    rows="4"
                    placeholder="Describe this job category..."
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary w-100"
                  disabled={saving || companies.length === 0}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                    ? "Update Category"
                    : "Create Category"}
                </button>

                {editingId && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary w-100 mt-2"
                    onClick={resetForm}
                  >
                    Cancel Editing
                  </button>
                )}
              </form>
            </div>
          </div>
        </div>

        <div className="col-lg-8">
          <div className="card border-0 shadow-sm">
            <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
              <h5 className="mb-0 fw-bold">Available Categories</h5>
              <button
                className="btn btn-sm btn-outline-primary"
                onClick={loadData}
                disabled={loading}
              >
                Refresh
              </button>
            </div>

            <div className="card-body p-0">
              {loading ? (
                <div className="text-center py-5">
                  <div className="spinner-border text-primary" role="status" />
                  <p className="text-muted mt-2 mb-0">
                    Loading categories...
                  </p>
                </div>
              ) : categories.length === 0 ? (
                <div className="text-center py-5">
                  <h6 className="fw-bold">No job categories yet</h6>
                  <p className="text-muted mb-0">
                    Use the form to create your first job category.
                  </p>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th className="ps-3">Category</th>
                        <th>Company</th>
                        <th>Description</th>
                        <th className="text-end pe-3">Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {categories.map((category) => (
                        <tr key={category.id}>
                          <td className="ps-3 fw-semibold">
                            {category.name}
                          </td>
                          <td>{getCompanyName(category)}</td>
                          <td>
                            {category.description || (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                          <td className="text-end pe-3">
                            <button
                              className="btn btn-sm btn-outline-primary me-2 mb-1"
                              onClick={() => handleEdit(category)}
                            >
                              Edit
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger mb-1"
                              onClick={() => handleDelete(category)}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
