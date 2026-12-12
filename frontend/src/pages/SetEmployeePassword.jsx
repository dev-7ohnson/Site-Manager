
import { useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { FaLock, FaEye, FaEyeSlash, FaCheckCircle } from "react-icons/fa";
import api from "../api/axios";

export default function SetEmployeePassword() {
  const { uid, token } = useParams();
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await api.post("/employees/activate-account/", {
        uid,
        token,
        password,
      });

      setSuccess(
        response.data?.message ||
          "Your account has been activated successfully."
      );

      setPassword("");
      setConfirmPassword("");

      setTimeout(() => {
        navigate("/login", { replace: true });
      }, 2500);
    } catch (err) {
      const data = err.response?.data;
      const passwordErrors = data?.password;

      setError(
        (Array.isArray(passwordErrors) && passwordErrors.join(" ")) ||
          data?.account ||
          data?.detail ||
          data?.message ||
          "Unable to activate your account. Check your setup link and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-vh-100 d-flex align-items-center justify-content-center bg-light p-3"
    >
      <div className="card border-0 shadow-sm w-100" style={{ maxWidth: 460 }}>
        <div className="card-body p-4 p-md-5">
          <div className="text-center mb-4">
            <div
              className="rounded-circle bg-primary bg-opacity-10 text-primary d-inline-flex align-items-center justify-content-center mb-3"
              style={{ width: 65, height: 65, fontSize: 25 }}
            >
              <FaLock />
            </div>

            <h3 className="fw-bold">Set Your Password</h3>
            <p className="text-muted mb-0">
              Create a secure password to activate your SITE MANAGER employee
              account.
            </p>
          </div>

          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}

          {success && (
            <div className="alert alert-success" role="alert">
              <FaCheckCircle className="me-2" />
              {success}
              <div className="small mt-2">
                Redirecting you to the login page...
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label className="form-label fw-semibold">
                New password
              </label>

              <div className="input-group">
                <input
                  type={showPassword ? "text" : "password"}
                  className="form-control"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  autoComplete="new-password"
                  required
                  disabled={loading || !!success}
                />

                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
              <small className="text-muted">
                Use at least 8 characters and avoid common passwords.
              </small>
            </div>

            <div className="mb-4">
              <label className="form-label fw-semibold">
                Confirm password
              </label>
              <input
                type="password"
                className="form-control"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Enter your password again"
                autoComplete="new-password"
                required
                disabled={loading || !!success}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary w-100 py-2"
              disabled={loading || !!success}
            >
              {loading ? "Activating account..." : "Activate My Account"}
            </button>
          </form>

          <div className="text-center mt-4">
            <small className="text-muted">
              Already activated your account?{" "}
              <Link to="/login" className="text-decoration-none">
                Sign in
              </Link>
            </small>
          </div>
        </div>
      </div>
    </div>
  );
}
