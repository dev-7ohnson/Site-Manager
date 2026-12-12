
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/axios";
import {
  FaUserPlus,
  FaBuilding,
  FaPhone,
  FaIdCard,
  FaLock,
} from "react-icons/fa";

export default function RegisterEmployee() {
  const navigate = useNavigate();

  const [companies, setCompanies] = useState([]);
  const [loadingCompanies, setLoadingCompanies] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    company_id: "",
    employee_number: "",
    phone: "",
    username: "",
    password: "",
    confirmPassword: "",
  });

  useEffect(() => {
    const loadCompanies = async () => {
      try {
        const response = await api.get(
          "/employees/registration-companies/"
        );
        setCompanies(response.data);
      } catch (err) {
        setError(
          err.response?.data?.detail ||
          "Unable to load companies. Please try again."
        );
      } finally {
        setLoadingCompanies(false);
      }
    };

    loadCompanies();
  }, []);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (form.password !== form.confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    if (form.password.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await api.post(
        "/employees/self-register/",
        {
          company_id: form.company_id,
          employee_number: form.employee_number.trim(),
          phone: form.phone.trim(),
          username: form.username.trim(),
          password: form.password,
        }
      );

      setSuccess(
        response.data.message ||
        "Registration submitted successfully. Await employer approval."
      );

      setForm({
        company_id: "",
        employee_number: "",
        phone: "",
        username: "",
        password: "",
        confirmPassword: "",
      });
    } catch (err) {
      const data = err.response?.data;
      const message =
        typeof data === "string"
          ? data
          : data?.detail ||
            Object.entries(data || {})
              .map(([key, value]) =>
                `${key}: ${Array.isArray(value) ? value.join(", ") : value}`
              )
              .join(" | ");

      setError(message || "Registration failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-7 col-lg-6">
          <div className="card shadow border-0">
            <div className="card-body p-4 p-md-5">
              <div className="text-center mb-4">
                <div className="text-primary mb-3">
                  <FaUserPlus size={38} />
                </div>
                <h3 className="fw-bold">Employee Registration</h3>
                <p className="text-muted">
                  Create your SITE MANAGER employee account.
                </p>
              </div>

              {error && (
                <div className="alert alert-danger">{error}</div>
              )}

              {success && (
                <div className="alert alert-success">
                  {success}
                  <div className="mt-2">
                    Your account will become active after your
                    employer or manager approves your registration.
                  </div>
                  <button
                    className="btn btn-outline-success btn-sm mt-3"
                    onClick={() => navigate("/login")}
                  >
                    Go to Login
                  </button>
                </div>
              )}

              {!success && (
                <form onSubmit={handleSubmit}>
                  <div className="mb-3">
                    <label className="form-label">
                      <FaBuilding className="me-2" />
                      Company
                    </label>
                    <select
                      className="form-select"
                      name="company_id"
                      value={form.company_id}
                      onChange={handleChange}
                      required
                      disabled={loadingCompanies}
                    >
                      <option value="">
                        {loadingCompanies
                          ? "Loading companies..."
                          : "Select your company"}
                      </option>
                      {companies.map((company) => (
                        <option key={company.id} value={company.id}>
                          {company.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mb-3">
                    <label className="form-label">
                      <FaIdCard className="me-2" />
                      Employee Number
                    </label>
                    <input
                      className="form-control"
                      name="employee_number"
                      value={form.employee_number}
                      onChange={handleChange}
                      placeholder="Enter your employee number"
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label">
                      <FaPhone className="me-2" />
                      Registered Phone Number
                    </label>
                    <input
                      className="form-control"
                      type="tel"
                      name="phone"
                      value={form.phone}
                      onChange={handleChange}
                      placeholder="e.g. 0712345678"
                      required
                    />
                    <small className="text-muted">
                      Use the phone number already recorded by your company.
                    </small>
                  </div>

                  <div className="mb-3">
                    <label className="form-label">Username</label>
                    <input
                      className="form-control"
                      name="username"
                      value={form.username}
                      onChange={handleChange}
                      placeholder="Choose a username"
                      autoComplete="username"
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label">
                      <FaLock className="me-2" />
                      Password
                    </label>
                    <input
                      className="form-control"
                      type="password"
                      name="password"
                      value={form.password}
                      onChange={handleChange}
                      autoComplete="new-password"
                      required
                    />
                  </div>

                  <div className="mb-4">
                    <label className="form-label">
                      Confirm Password
                    </label>
                    <input
                      className="form-control"
                      type="password"
                      name="confirmPassword"
                      value={form.confirmPassword}
                      onChange={handleChange}
                      autoComplete="new-password"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary w-100"
                    disabled={submitting || loadingCompanies}
                  >
                    {submitting
                      ? "Submitting..."
                      : "Submit Registration"}
                  </button>
                </form>
              )}

              <div className="text-center mt-4">
                Already registered?{" "}
                <Link to="/login">Sign in</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
