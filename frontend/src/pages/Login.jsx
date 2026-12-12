
import { useState } from "react";
import { Navigate, useNavigate, Link } from "react-router-dom";
import {
  FaHardHat,
  FaLock,
  FaUser,
} from "react-icons/fa";

import { useAuth } from "../context/AuthContext";

export default function Login() {
  const {
    login,
    loading,
    authLoading,
    isAuthenticated,
    user,
    logout,
  } = useAuth();

  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  if (authLoading) {
    return (
      <div className="d-flex justify-content-center align-items-center vh-100">
        <div className="spinner-border text-primary" />
      </div>
    );
  }

  if (isAuthenticated && user?.role === "EMPLOYEE") {
    return <Navigate to="/employee-portal" replace />;
  }

  if (
    isAuthenticated &&
    ["MANAGEMENT", "ADMIN"].includes(user?.role)
  ) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const profile = await login(username, password);

      if (profile.role === "EMPLOYEE") {
        navigate("/employee-portal", { replace: true });
      } else if (
        ["MANAGEMENT", "ADMIN"].includes(profile.role)
      ) {
        navigate("/dashboard", { replace: true });
      } else {
        setError(
          "Your account is not linked to an active company membership. Please contact your company administrator."
        );
      }
    } catch (err) {
      const data = err.response?.data;

      setError(
        data?.detail ||
        data?.non_field_errors?.[0] ||
        "Login failed. Check your username and password."
      );
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">

        <div className="text-center mb-4">
          <div className="brand-icon">
            <FaHardHat />
          </div>

          <h2 className="fw-bold mt-3">
            SITE MANAGER
          </h2>

          <p className="text-muted">
            Construction Management System
          </p>
        </div>

        {error && (
          <div className="alert alert-danger">
            {error}
          </div>
        )}

        {isAuthenticated && (
          <div className="alert alert-warning">
            This account has no recognized company role.
            Please contact your administrator.

            <button
              className="btn btn-outline-danger btn-sm d-block mt-2"
              onClick={logout}
              type="button"
            >
              Sign out
            </button>
          </div>
        )}

        {!isAuthenticated && (
          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label className="form-label">
                Username
              </label>

              <div className="input-group">
                <span className="input-group-text">
                  <FaUser />
                </span>

                <input
                  type="text"
                  className="form-control"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username"
                  required
                />
              </div>
            </div>

            <div className="mb-4">
              <label className="form-label">
                Password
              </label>

              <div className="input-group">
                <span className="input-group-text">
                  <FaLock />
                </span>

                <input
                  type="password"
                  className="form-control"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  required
                />
              </div>
            </div>

            <button
              className="btn btn-primary w-100 py-2"
              type="submit"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>

            <div className="text-center mt-3">
              <span className="text-muted">
                New employee?{" "}
              </span>

              <Link to="/register-employee">
                Create an account
              </Link>
            </div>
          </form>
        )}

        <p className="text-center text-muted mt-4 mb-0 small">
          Secure access for construction teams
        </p>

      </div>
    </div>
  );
}
