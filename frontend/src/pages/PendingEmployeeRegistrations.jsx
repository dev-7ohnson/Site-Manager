
import { useEffect, useState, useCallback } from "react";
import api from "../api/axios";
import {
  FaUsers,
  FaCheckCircle,
  FaSync,
  FaPhone,
  FaIdCard,
} from "react-icons/fa";

export default function PendingEmployeeRegistrations() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadRegistrations = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get(
        "/employees/pending-registrations/"
      );
      setEmployees(response.data);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to load pending registrations."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRegistrations();
  }, [loadRegistrations]);

  const approveEmployee = async (employee) => {
    const confirmed = window.confirm(
      `Approve ${employee.name}'s employee account?`
    );

    if (!confirmed) return;

    setApprovingId(employee.id);
    setError("");
    setSuccess("");

    try {
      const response = await api.post(
        `/employees/${employee.id}/approve-registration/`
      );

      setSuccess(
        response.data.message ||
        `${employee.name}'s account has been approved.`
      );

      setEmployees((current) =>
        current.filter((item) => item.id !== employee.id)
      );
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Unable to approve this registration."
      );
    } finally {
      setApprovingId(null);
    }
  };

  return (
    <div className="container-fluid py-4">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h3 className="fw-bold mb-1">
            <FaUsers className="me-2 text-primary" />
            Employee Registrations
          </h3>
          <p className="text-muted mb-0">
            Review and approve employee account requests.
          </p>
        </div>

        <button
          className="btn btn-outline-primary"
          onClick={loadRegistrations}
          disabled={loading}
        >
          <FaSync className="me-2" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="alert alert-danger">{error}</div>
      )}

      {success && (
        <div className="alert alert-success">{success}</div>
      )}

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <div className="d-flex justify-content-between align-items-center">
            <strong>Pending Approvals</strong>
            <span className="badge bg-warning text-dark">
              {employees.length} Pending
            </span>
          </div>
        </div>

        <div className="card-body">
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" />
              <p className="mt-2 text-muted">
                Loading registrations...
              </p>
            </div>
          ) : employees.length === 0 ? (
            <div className="text-center py-5">
              <FaCheckCircle
                size={42}
                className="text-success mb-3"
              />
              <h5>No pending registrations</h5>
              <p className="text-muted">
                There are currently no employee accounts awaiting approval.
              </p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead className="table-light">
                  <tr>
                    <th>Employee</th>
                    <th>Employee Number</th>
                    <th>Company</th>
                    <th>Username</th>
                    <th>Phone</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {employees.map((employee) => (
                    <tr key={employee.id}>
                      <td className="fw-semibold">
                        {employee.name}
                      </td>
                      <td>
                        <FaIdCard className="me-2 text-muted" />
                        {employee.employee_number}
                      </td>
                      <td>{employee.company}</td>
                      <td>{employee.username}</td>
                      <td>
                        <FaPhone className="me-2 text-muted" />
                        {employee.phone}
                      </td>
                      <td>
                        <span className="badge bg-warning text-dark">
                          Pending
                        </span>
                      </td>
                      <td>
                        <button
                          className="btn btn-success btn-sm"
                          onClick={() => approveEmployee(employee)}
                          disabled={approvingId === employee.id}
                        >
                          <FaCheckCircle className="me-1" />
                          {approvingId === employee.id
                            ? "Approving..."
                            : "Approve"}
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
  );
}
