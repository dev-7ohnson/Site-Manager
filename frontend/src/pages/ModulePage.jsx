
import { useLocation } from "react-router-dom";

const moduleNames = {
  "/companies": "Company Management",
  "/projects": "Project Management",
  "/sites": "Construction Sites",
  "/employees": "Employee Management",
  "/attendance": "Attendance Management",
  "/tasks": "Task Management",
  "/payroll": "Payroll Management",
  "/payments": "Employee Payments",
  "/reports": "Reports Management",
  "/performance": "Employee Performance",
};

export default function ModulePage() {
  const location = useLocation();
  const title = moduleNames[location.pathname] || "Management";

  return (
    <div>
      <div className="page-heading">
        <div>
          <h3>{title}</h3>
          <p>Manage and monitor your construction operations.</p>
        </div>
      </div>

      <div className="module-placeholder">
        <h5>{title}</h5>
        <p>
          This module is ready for its frontend implementation.
          It will be connected to your Django REST API.
        </p>
        <span className="badge text-bg-primary">
          Module setup
        </span>
      </div>
    </div>
  );
}
