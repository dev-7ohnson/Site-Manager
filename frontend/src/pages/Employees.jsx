
import { useEffect, useState } from "react";
import api from "../api/axios";

const GENDERS = [
  ["MALE", "Male"],
  ["FEMALE", "Female"],
  ["OTHER", "Other"],
  ["NOT_SPECIFIED", "Prefer not to say"],
];

const EMPLOYMENT_STATUSES = [
  ["ACTIVE", "Active"],
  ["INACTIVE", "Inactive"],
  ["SUSPENDED", "Suspended"],
  ["TERMINATED", "Terminated"],
];

const emptyEmployee = {
  company: "",
  membership: "",
  employee_number: "",
  first_name: "",
  middle_name: "",
  last_name: "",
  gender: "NOT_SPECIFIED",
  date_of_birth: "",
  national_id: "",
  phone: "",
  email: "",
  address: "",
  emergency_contact_name: "",
  emergency_contact_phone: "",
  job_category: "",
  date_joined: "",
  employment_status: "ACTIVE",
};

const emptyCategory = {
  company: "",
  name: "",
  description: "",
};

const emptyAssignment = {
  employee: "",
  site: "",
  assigned_from: "",
  assigned_until: "",
  is_active: true,
};

function getResults(data) {
  if (Array.isArray(data)) return data;
  return data?.results || [];
}

function showDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString();
}

function getErrorMessage(err) {
  const data = err.response?.data;

  if (data && typeof data === "object") {
    return Object.entries(data)
      .map(([field, value]) => {
        const message = Array.isArray(value)
          ? value.join(", ")
          : typeof value === "object"
            ? JSON.stringify(value)
            : value;
        return `${field}: ${message}`;
      })
      .join(" | ");
  }

  return "An error occurred. Please try again.";
}

export default function Employees() {
  const [activeTab, setActiveTab] = useState("employees");

  const [employees, setEmployees] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [categories, setCategories] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [sites, setSites] = useState([]);
  const [members, setMembers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

  const [showEmployeeForm, setShowEmployeeForm] = useState(false);
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [showAssignmentForm, setShowAssignmentForm] = useState(false);

  const [editingEmployee, setEditingEmployee] = useState(null);
  const [editingCategory, setEditingCategory] = useState(null);
  const [editingAssignment, setEditingAssignment] = useState(null);

  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [accountTarget, setAccountTarget] = useState(null);
  const [accountUsername, setAccountUsername] = useState("");
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [setupLink, setSetupLink] = useState("");

  const [employeeForm, setEmployeeForm] = useState(emptyEmployee);
  const [categoryForm, setCategoryForm] = useState(emptyCategory);
  const [assignmentForm, setAssignmentForm] = useState(emptyAssignment);

  useEffect(() => {
    loadAllData();
  }, []);

  async function loadAllData() {
    setLoading(true);
    setError("");

    try {
      const [
        employeeRes,
        companyRes,
        categoryRes,
        assignmentRes,
        siteRes,
      ] = await Promise.all([
        api.get("/employees/"),
        api.get("/companies/"),
        api.get("/employees/categories/"),
        api.get("/employees/assignments/"),
        api.get("/projects/sites/"),
      ]);

      setEmployees(getResults(employeeRes.data));
      setCompanies(getResults(companyRes.data));
      setCategories(getResults(categoryRes.data));
      setAssignments(getResults(assignmentRes.data));
      setSites(getResults(siteRes.data));
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        getErrorMessage(err)
      );
    } finally {
      setLoading(false);
    }
  }

  async function loadCompanyOptions(companyId) {
    if (!companyId) {
      setMembers([]);
      return;
    }

    try {
      const response = await api.get(
        `/companies/${companyId}/members/`
      );
      setMembers(getResults(response.data));
    } catch {
      setMembers([]);
      setError("Unable to load company members.");
    }
  }

  function handleEmployeeChange(e) {
    const { name, value } = e.target;

    setEmployeeForm((previous) => ({
      ...previous,
      [name]: value,
      ...(name === "company"
        ? { membership: "", job_category: "" }
        : {}),
    }));

    if (name === "company") {
      loadCompanyOptions(value);
    }
  }

  function openNewEmployee() {
    setEditingEmployee(null);
    setEmployeeForm(emptyEmployee);
    setMembers([]);
    setSelectedEmployee(null);
    setError("");
    setSuccess("");
    setShowEmployeeForm(true);
  }

  async function openEditEmployee(employee) {
    setEditingEmployee(employee);
    setSelectedEmployee(null);
    setError("");
    setSuccess("");

    setEmployeeForm({
      company: employee.company || "",
      membership: employee.membership || "",
      employee_number: employee.employee_number || "",
      first_name: employee.first_name || "",
      middle_name: employee.middle_name || "",
      last_name: employee.last_name || "",
      gender: employee.gender || "NOT_SPECIFIED",
      date_of_birth: employee.date_of_birth || "",
      national_id: employee.national_id || "",
      phone: employee.phone || "",
      email: employee.email || "",
      address: employee.address || "",
      emergency_contact_name: employee.emergency_contact_name || "",
      emergency_contact_phone: employee.emergency_contact_phone || "",
      job_category: employee.job_category || "",
      date_joined: employee.date_joined || "",
      employment_status: employee.employment_status || "ACTIVE",
    });

    setShowEmployeeForm(true);

    if (employee.company) {
      await loadCompanyOptions(employee.company);
    }
  }

  async function saveEmployee(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      ...employeeForm,
      company: Number(employeeForm.company),
      membership: employeeForm.membership
        ? Number(employeeForm.membership)
        : null,
      job_category: employeeForm.job_category
        ? Number(employeeForm.job_category)
        : null,
      date_of_birth: employeeForm.date_of_birth || null,
    };

    try {
      if (editingEmployee) {
        await api.patch(
          `/employees/${editingEmployee.id}/`,
          payload
        );
        setSuccess("Employee updated successfully.");
      } else {
        await api.post("/employees/", payload);
        setSuccess("Employee registered successfully.");
      }

      setShowEmployeeForm(false);
      setEditingEmployee(null);
      await loadAllData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function viewEmployee(employee) {
    setError("");

    try {
      const response = await api.get(
        `/employees/${employee.id}/`
      );
      setSelectedEmployee(response.data);
      setShowEmployeeForm(false);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function deleteEmployee(employee) {
    if (
      !window.confirm(
        `Are you sure you want to delete ${employee.full_name || employee.first_name}?`
      )
    ) return;

    setError("");
    setSuccess("");

    try {
      await api.delete(`/employees/${employee.id}/`);
      setSuccess("Employee deleted successfully.");
      setSelectedEmployee(null);
      await loadAllData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

async function activateEmployeeLogin(employee) {
  if (!employee.employee_number?.trim()) {
    setError("This employee does not have an employee number.");
    return;
  }

  if (!employee.phone?.trim()) {
    setError("This employee does not have a registered phone number.");
    return;
  }

  const confirmed = window.confirm(
    `Activate login for ${employee.full_name}?\n\n` +
    `Username: ${employee.employee_number}\n` +
    `Temporary password: ${employee.phone}\n\n` +
    `The employee will be able to sign in immediately.`
  );

  if (!confirmed) return;

  setCreatingAccount(true);
  setError("");
  setSuccess("");
  setSetupLink("");

  try {
    const response = await api.post(
      `/employees/${employee.id}/activate-login/`
    );

    setSuccess(
      `${response.data.message} Username: ${response.data.username}. ` +
      `Initial password: the employee's registered phone number.`
    );

    setAccountTarget(null);
    await loadAllData();
  } catch (err) {
    setError(getErrorMessage(err));
  } finally {
    setCreatingAccount(false);
  }
}

  function openNewCategory() {
    setEditingCategory(null);
    setCategoryForm(emptyCategory);
    setError("");
    setSuccess("");
    setShowCategoryForm(true);
  }

  function openEditCategory(category) {
    setEditingCategory(category);
    setCategoryForm({
      company: category.company || "",
      name: category.name || "",
      description: category.description || "",
    });
    setShowCategoryForm(true);
    setError("");
  }

  async function saveCategory(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      ...categoryForm,
      company: Number(categoryForm.company),
    };

    try {
      if (editingCategory) {
        await api.patch(
          `/employees/categories/${editingCategory.id}/`,
          payload
        );
        setSuccess("Job category updated successfully.");
      } else {
        await api.post("/employees/categories/", payload);
        setSuccess("Job category created successfully.");
      }

      setShowCategoryForm(false);
      setEditingCategory(null);
      await loadAllData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function deleteCategory(category) {
    if (!window.confirm(`Delete job category "${category.name}"?`)) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      await api.delete(
        `/employees/categories/${category.id}/`
      );
      setSuccess("Job category deleted successfully.");
      await loadAllData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  function openNewAssignment() {
    setEditingAssignment(null);
    setAssignmentForm(emptyAssignment);
    setError("");
    setSuccess("");
    setShowAssignmentForm(true);
  }

  function openEditAssignment(assignment) {
    setEditingAssignment(assignment);
    setAssignmentForm({
      employee: assignment.employee || "",
      site: assignment.site || "",
      assigned_from: assignment.assigned_from || "",
      assigned_until: assignment.assigned_until || "",
      is_active: assignment.is_active,
    });
    setShowAssignmentForm(true);
    setError("");
  }

  async function saveAssignment(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    const payload = {
      ...assignmentForm,
      employee: Number(assignmentForm.employee),
      site: Number(assignmentForm.site),
      assigned_until: assignmentForm.assigned_until || null,
      is_active: Boolean(assignmentForm.is_active),
    };

    try {
      if (editingAssignment) {
        await api.patch(
          `/employees/assignments/${editingAssignment.id}/`,
          payload
        );
        setSuccess("Site assignment updated successfully.");
      } else {
        await api.post("/employees/assignments/", payload);
        setSuccess("Employee assigned to site successfully.");
      }
success
      setShowAssignmentForm(false);
      setEditingAssignment(null);
      await loadAllData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function deleteAssignment(assignment) {
    if (!window.confirm("Delete this employee site assignment?")) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      await api.delete(
        `/employees/assignments/${assignment.id}/`
      );
      setSuccess("Site assignment deleted successfully.");
      await loadAllData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  function statusBadge(status) {
    const colors = {
      ACTIVE: "success",
      INACTIVE: "secondary",
      SUSPENDED: "warning",
      TERMINATED: "danger",
    };

    return (
      <span className={`badge text-bg-${colors[status] || "secondary"}`}>
        {status || "UNKNOWN"}
      </span>
    );
  }

  const filteredEmployees = employees.filter((employee) => {
    const term = search.toLowerCase();

    return (
      employee.full_name?.toLowerCase().includes(term) ||
      employee.employee_number?.toLowerCase().includes(term) ||
      employee.phone?.toLowerCase().includes(term) ||
      employee.national_id?.toLowerCase().includes(term) ||
      employee.company_name?.toLowerCase().includes(term)
    );
  });

  const filteredCategories = categories.filter((category) => {
    const term = search.toLowerCase();

    return (
      category.name?.toLowerCase().includes(term) ||
      category.company_name?.toLowerCase().includes(term)
    );
  });
selectedEmployee
  const filteredAssignments = assignments.filter((assignment) => {
    const term = search.toLowerCase();

    return (
      assignment.employee_name?.toLowerCase().includes(term) ||
      assignment.site_name?.toLowerCase().includes(term) ||
      assignment.project_name?.toLowerCase().includes(term)
    );
  });

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" />
        <p className="mt-2">Loading employee management...</p>
      </div>
    );
  }

  return (
    <div className="container-fluid">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Employee Management</h3>
          <p className="text-muted mb-0">
            Manage your workforce, job categories and site assignments.
          </p>
        </div>

        {activeTab === "employees" && (
          <button className="btn btn-primary" onClick={openNewEmployee}>
            <i className="bi bi-person-plus me-2" />
            Register Employee
          </button>
        )}

        {activeTab === "categories" && (
          <button className="btn btn-primary" onClick={openNewCategory}>
            <i className="bi bi-plus-lg me-2" />
            Add Job Category
          </button>
        )}

        {activeTab === "assignments" && (
          <button className="btn btn-primary" onClick={openNewAssignment}>
            <i className="bi bi-plus-lg me-2" />
            Assign Employee
          </button>
        )}
      </div>

      {error && (
        <div className="alert alert-danger alert-dismissible">
          {error}
          <button className="btn-close" onClick={() => setError("")} />
        </div>
      )}

 {success && (
  <div className="alert alert-success">
    <div className="d-flex justify-content-between">
      <strong>{success}</strong>
      <button
        className="btn-close"
        onClick={() => setSuccess("")}
      />
    </div>

    {setupLink && (
      <div className="mt-3">
        <label className="form-label fw-semibold">
          Employee password-setup link
        </label>

        <div className="input-group">
          <input
            className="form-control"
            value={setupLink}
            readOnly
          />

          <button
            type="button"
            className="btn btn-outline-success"
            onClick={() => {
              navigator.clipboard.writeText(setupLink);
              setSuccess("Setup link copied. Share it securely with the employee.");
            }}
          >
            Copy link
          </button>
        </div>

        <small className="text-muted">
          This link contains a private activation token. Share it only with the intended employee.
        </small>
      </div>
    )}
  </div>
)}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body pb-0">
          <ul className="nav nav-tabs">
            <li className="nav-item">
              <button
                className={`nav-link ${activeTab === "employees" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("employees");
                  setSearch("");
                  setShowEmployeeForm(false);
                  setSelectedEmployee(null);
                }}
              >
                Employees ({employees.length})
              </button>
            </li>
            <li className="nav-item">
              <button
                className={`nav-link ${activeTab === "categories" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("categories");
                  setSearch("");
                  setShowCategoryForm(false);
                }}
              >
                Job Categories ({categories.length})
              </button>
            </li>

            <li className="nav-item">
              <button
                className={`nav-link ${activeTab === "assignments" ? "active" : ""}`}
                onClick={() => {
                  setActiveTab("assignments");
                  setSearch("");
                  setShowAssignmentForm(false);
                }}
              >
                Site Assignments ({assignments.length})
              </button>
            </li>
          </ul>
        </div>
      </div>

      {activeTab === "employees" && (
        <>
          {showEmployeeForm ? (
            <div className="card border-0 shadow-sm">
              <div className="card-header bg-white py-3">
                <h5 className="fw-bold mb-0">
                  {editingEmployee ? "Update Employee" : "Register New Employee"}
                </h5>
              </div>

              <div className="card-body">
                <form onSubmit={saveEmployee}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Company *</label>
                      <select
                        className="form-select"
                        name="company"
                        value={employeeForm.company}
                        onChange={handleEmployeeChange}
                        disabled={Boolean(editingEmployee)}
                        required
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
                      <label className="form-label">Employee Number *</label>
                      <input
                        className="form-control"
                        name="employee_number"
                        value={employeeForm.employee_number}
                        onChange={handleEmployeeChange}
                        required
                      />
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">First Name *</label>
                      <input
                        className="form-control"
                        name="first_name"
                        value={employeeForm.first_name}
                        onChange={handleEmployeeChange}
                        required
                      />
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">Middle Name</label>
                      <input
                        className="form-control"
                        name="middle_name"
                        value={employeeForm.middle_name}
                        onChange={handleEmployeeChange}
                      />
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">Last Name *</label>
                      <input
                        className="form-control"
                        name="last_name"
                        value={employeeForm.last_name}
                        onChange={handleEmployeeChange}
                        required
                      />
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">Gender</label>
                      <select
                        className="form-select"
                        name="gender"
                        value={employeeForm.gender}
                        onChange={handleEmployeeChange}
                      >
                        {GENDERS.map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">Date of Birth</label>
                      <input
                        type="date"
                        className="form-control"
                        name="date_of_birth"
                        value={employeeForm.date_of_birth}
                        onChange={handleEmployeeChange}
                      />
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">National ID</label>
                      <input
                        className="form-control"
                        name="national_id"
                        value={employeeForm.national_id}
                        onChange={handleEmployeeChange}
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Phone Number *</label>
                      <input
                        className="form-control"
                        name="phone"
                        value={employeeForm.phone}
                        onChange={handleEmployeeChange}
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Email</label>
                      <input
                        type="email"
                        className="form-control"
                        name="email"
                        value={employeeForm.email}
                        onChange={handleEmployeeChange}
                      />
                    </div>

                    <div className="col-12">
                      <label className="form-label">Residential Address</label>
                      <textarea
                        className="form-control"
                        rows="2"
                        name="address"
                        value={employeeForm.address}
                        onChange={handleEmployeeChange}
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Job Category</label>
                      <select
                        className="form-select"
                        name="job_category"
                        value={employeeForm.job_category}
                        onChange={handleEmployeeChange}
                        disabled={!employeeForm.company}
                      >
                        <option value="">Select job category</option>
                        {categories
                          .filter(
                            (category) =>
                              String(category.company) ===
                              String(employeeForm.company)
                          )
                          .map((category) => (
                            <option key={category.id} value={category.id}>
                              {category.name}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Link to User Account</label>
                      <select
                        className="form-select"
                        name="membership"
                        value={employeeForm.membership}
                        onChange={handleEmployeeChange}
                        disabled={!employeeForm.company}
                      >
                        <option value="">No linked user account</option>
                        {members.map((member) => (
                          <option key={member.id} value={member.id}>
                            {member.username} — {member.role}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">Date Joined *</label>
                      <input
                        type="date"
                        className="form-control"
                        name="date_joined"
                        value={employeeForm.date_joined}
                        onChange={handleEmployeeChange}
                        required
                      />
                    </div>

                    <div className="col-md-4">
                      <label className="form-label">Employment Status</label>
                      <select
                        className="form-select"
                        name="employment_status"
                        value={employeeForm.employment_status}
                        onChange={handleEmployeeChange}
                      >
                        {EMPLOYMENT_STATUSES.map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Emergency Contact Name</label>
                      <input
                        className="form-control"
                        name="emergency_contact_name"
                        value={employeeForm.emergency_contact_name}
                        onChange={handleEmployeeChange}
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Emergency Contact Phone</label>
                      <input
                        className="form-control"
                        name="emergency_contact_phone"
                        value={employeeForm.emergency_contact_phone}
                        onChange={handleEmployeeChange}
                      />
                    </div>
                  </div>

                  <div className="d-flex gap-2 mt-4">
                    <button className="btn btn-primary" disabled={saving}>
                      {saving ? "Saving..." : editingEmployee ? "Update Employee" : "Register Employee"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setShowEmployeeForm(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          ) : selectedEmployee ? (
            <div className="card border-0 shadow-sm">
              <div className="card-header bg-white d-flex justify-content-between align-items-center py-3">
                <h5 className="fw-bold mb-0">Employee Profile</h5>
                <button
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setSelectedEmployee(null)}
                >
                  Back to Employees
                </button>
              </div>

              <div className="card-body">
                <div className="d-flex flex-wrap justify-content-between gap-3 mb-4">
                  <div>
                    <h4 className="fw-bold mb-1">
                      {selectedEmployee.full_name}
                    </h4>
                    <p className="text-muted mb-2">
                      Employee No: {selectedEmployee.employee_number}
                    </p>
                    {statusBadge(selectedEmployee.employment_status)}
                  </div>

                  <div className="d-flex gap-2 align-items-start">
                    <button
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => openEditEmployee(selectedEmployee)}
                    >
                      Edit Employee
                    </button>
                    <button
                      className="btn btn-outline-danger btn-sm"
                      onClick={() => deleteEmployee(selectedEmployee)}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div className="row g-4">
                  {[
                    ["Company", selectedEmployee.company_name],
                    ["Job Category", selectedEmployee.job_category_name],
                    ["Phone", selectedEmployee.phone],
                    ["Email", selectedEmployee.email],
                    ["National ID", selectedEmployee.national_id],
                    ["Gender", selectedEmployee.gender],
                    ["Date of Birth", showDate(selectedEmployee.date_of_birth)],
                    ["Date Joined", showDate(selectedEmployee.date_joined)],
                    ["Linked Account", selectedEmployee.membership_username],
                    ["Address", selectedEmployee.address],
                    ["Emergency Contact", selectedEmployee.emergency_contact_name],
                    ["Emergency Phone", selectedEmployee.emergency_contact_phone],
                  ].map(([label, value]) => (
                    <div className="col-md-6" key={label}>
                      <small className="text-muted">{label}</small>
                      <p className="fw-semibold mb-0">{value || "—"}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="row g-3 mb-4">
                <div className="col-md-4">
                  <div className="card border-0 shadow-sm">
                    <div className="card-body">
                      <small className="text-muted">Total Employees</small>
                      <h3 className="fw-bold mb-0">{employees.length}</h3>
                    </div>
                  </div>
                </div>

                <div className="col-md-4">
                  <div className="card border-0 shadow-sm">
                    <div className="card-body">
                      <small className="text-muted">Active Employees</small>
                      <h3 className="fw-bold mb-0">
                        {employees.filter((e) => e.employment_status === "ACTIVE").length}
                      </h3>
                    </div>
                  </div>
                </div>

                <div className="col-md-4">
                  <div className="card border-0 shadow-sm">
                    <div className="card-body">
                      <small className="text-muted">Suspended Employees</small>
                      <h3 className="fw-bold mb-0">
                        {employees.filter((e) => e.employment_status === "SUSPENDED").length}
                      </h3>
                    </div>
                  </div>
                </div>
              </div>

              <div className="card border-0 shadow-sm">
                <div className="card-body">
                  <div className="row align-items-center mb-3">
                    <div className="col-md-6">
                      <h5 className="fw-bold mb-0">Employee Directory</h5>
                    </div>
                    <div className="col-md-6 mt-3 mt-md-0">
                      <input
                        className="form-control"
                        placeholder="Search name, employee number, phone..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="table-responsive">
                    <table className="table table-hover align-middle">
                      <thead className="table-light">
                        <tr>
                          <th>Employee</th>
                          <th>Company</th>
                          <th>Job Category</th>
                          <th>Phone</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredEmployees.map((employee) => (
                          <tr key={employee.id}>
                            <td>
                              <div className="fw-semibold">
                                {employee.full_name}
                              </div>
                              <small className="text-muted">
                                {employee.employee_number}
                              </small>
                            </td>
                            <td>{employee.company_name || "—"}</td>
                            <td>{employee.job_category_name || "—"}</td>
                            <td>{employee.phone || "—"}</td>
                            <td>{statusBadge(employee.employment_status)}</td>
                            <td>
                              <div className="d-flex flex-wrap gap-1">
                                <button
                                    className="btn btn-sm btn-outline-primary"
                                    onClick={() => viewEmployee(employee)}
                                >
                                  View
                                </button>

                                <button
                                    className="btn btn-sm btn-outline-secondary"
                                    onClick={() => openEditEmployee(employee)}
                                >
                                  Edit
                                </button>


                                <button
                                    className="btn btn-sm btn-outline-success"
                                    onClick={() => activateEmployeeLogin(employee)}
                                    disabled={creatingAccount}
                                >
                                  Activate Login
                                </button>


                                <button
                                    className="btn btn-sm btn-outline-danger"
                                    onClick={() => deleteEmployee(employee)}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}

                        {filteredEmployees.length === 0 && (
                          <tr>
                            <td colSpan="6" className="text-center text-muted py-5">
                              No employees found. Register your first employee.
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
        </>
      )}

      {activeTab === "categories" && (
        <>
          {showCategoryForm ? (
            <div className="card border-0 shadow-sm">
              <div className="card-header bg-white py-3">
                <h5 className="fw-bold mb-0">
                  {editingCategory ? "Update Job Category" : "Create Job Category"}
                </h5>
              </div>
              <div className="card-body">
                <form onSubmit={saveCategory}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Company *</label>
                      <select
                        className="form-select"
                        value={categoryForm.company}
                        onChange={(e) =>
                          setCategoryForm({
                            ...categoryForm,
                            company: e.target.value,
                          })
                        }
                        disabled={Boolean(editingCategory)}
                        required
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
                      <label className="form-label">Category Name *</label>
                      <input
                        className="form-control"
                        value={categoryForm.name}
                        onChange={(e) =>
                          setCategoryForm({
                            ...categoryForm,
                            name: e.target.value,
                          })
                        }
                        placeholder="e.g. Mason, Electrician, Plumber"
                        required
                      />
                    </div>

                    <div className="col-12">
                      <label className="form-label">Description</label>
                      <textarea
                        className="form-control"
                        rows="3"
                        value={categoryForm.description}
                        onChange={(e) =>
                          setCategoryForm({
                            ...categoryForm,
                            description: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="d-flex gap-2 mt-4">
                    <button className="btn btn-primary" disabled={saving}>
                      {saving ? "Saving..." : "Save Category"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setShowCategoryForm(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          ) : (
            <div className="card border-0 shadow-sm">
              <div className="card-body">
                <div className="row align-items-center mb-3">
                  <div className="col-md-6">
                    <h5 className="fw-bold mb-0">Job Categories</h5>
                  </div>
                  <div className="col-md-6 mt-3 mt-md-0">
                    <input
                      className="form-control"
                      placeholder="Search job categories..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                </div>

                <div className="table-responsive">
                  <table className="table table-hover align-middle">
                    <thead className="table-light">
                      <tr>
                        <th>Category</th>
                        <th>Company</th>
                        <th>Description</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredCategories.map((category) => (
                        <tr key={category.id}>
                          <td className="fw-semibold">{category.name}</td>
                          <td>{category.company_name || "—"}</td>
                          <td>{category.description || "—"}</td>
                          <td>
                            <div className="d-flex gap-1">
                              <button
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => openEditCategory(category)}
                              >
                                Edit
                              </button>
                              <button
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => deleteCategory(category)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filteredCategories.length === 0 && (
                        <tr>
                          <td colSpan="4" className="text-center text-muted py-5">
                            No job categories found. Add your first category.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {activeTab === "assignments" && (
        <>
          {showAssignmentForm ? (
            <div className="card border-0 shadow-sm">
              <div className="card-header bg-white py-3">
                <h5 className="fw-bold mb-0">
                  {editingAssignment ? "Update Site Assignment" : "Assign Employee to Site"}
                </h5>
              </div>
              <div className="card-body">
                <form onSubmit={saveAssignment}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Employee *</label>
                      <select
                        className="form-select"
                        value={assignmentForm.employee}
                        onChange={(e) =>
                          setAssignmentForm({
                            ...assignmentForm,
                            employee: e.target.value,
                          })
                        }
                        required
                      >
                        <option value="">Select employee</option>
                        {employees.map((employee) => (
                          <option key={employee.id} value={employee.id}>
                            {employee.full_name} — {employee.employee_number}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Construction Site *</label>
                      <select
                        className="form-select"
                        value={assignmentForm.site}
                        onChange={(e) =>
                          setAssignmentForm({
                            ...assignmentForm,
                            site: e.target.value,
                          })
                        }
                        required
                      >
                        <option value="">Select construction site</option>
                        {sites.map((site) => (
                          <option key={site.id} value={site.id}>
                            {site.name} — {site.site_code}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Assignment Start Date *</label>
                      <input
                        type="date"
                        className="form-control"
                        value={assignmentForm.assigned_from}
                        onChange={(e) =>
                          setAssignmentForm({
                            ...assignmentForm,
                            assigned_from: e.target.value,
                          })
                        }
                        required
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="form-label">Assignment End Date</label>
                      <input
                        type="date"
                        className="form-control"
                        value={assignmentForm.assigned_until}
                        onChange={(e) =>
                          setAssignmentForm({
                            ...assignmentForm,
                            assigned_until: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="col-12">
                      <div className="form-check">
                        <input
                          id="assignment-active"
                          type="checkbox"
                          className="form-check-input"
                          checked={assignmentForm.is_active}
                          onChange={(e) =>
                            setAssignmentForm({
                              ...assignmentForm,
                              is_active: e.target.checked,
                            })
                          }
                        />
                        <label
                          className="form-check-label"
                          htmlFor="assignment-active"
                        >
                          Assignment is active
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="d-flex gap-2 mt-4">
                    <button className="btn btn-primary" disabled={saving}>
                      {saving ? "Saving..." : "Save Assignment"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setShowAssignmentForm(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          ) : (
            <div className="card border-0 shadow-sm">
              <div className="card-body">
                <div className="row align-items-center mb-3">
                  <div className="col-md-6">
                    <h5 className="fw-bold mb-0">Employee Site Assignments</h5>
                  </div>
                  <div className="col-md-6 mt-3 mt-md-0">
                    <input
                      className="form-control"
                      placeholder="Search employee, site or project..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                </div>

                <div className="table-responsive">
                  <table className="table table-hover align-middle">
                    <thead className="table-light">
                      <tr>
                        <th>Employee</th>
                        <th>Project</th>
                        <th>Construction Site</th>
                        <th>Start Date</th>
                        <th>End Date</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAssignments.map((assignment) => (
                        <tr key={assignment.id}>
                          <td className="fw-semibold">
                            {assignment.employee_name || "—"}
                          </td>
                          <td>{assignment.project_name || "—"}</td>
                          <td>{assignment.site_name || "—"}</td>
                          <td>{showDate(assignment.assigned_from)}</td>
                          <td>{showDate(assignment.assigned_until)}</td>
                          <td>
                            <span
                              className={`badge text-bg-${assignment.is_active ? "success" : "secondary"}`}
                            >
                              {assignment.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td>
                            <div className="d-flex gap-1">
                              <button
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => openEditAssignment(assignment)}
                              >
                                Edit
                              </button>
                              <button
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => deleteAssignment(assignment)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filteredAssignments.length === 0 && (
                        <tr>
                          <td colSpan="7" className="text-center text-muted py-5">
                            No site assignments found. Assign your first employee.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>

                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
  }
