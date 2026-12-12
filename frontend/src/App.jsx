
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ModulePage from "./pages/ModulePage";
import DashboardLayout from "./layouts/DashboardLayout";

import Companies from "./pages/Companies";
import Projects from "./pages/Projects";
import ConstructionSites from "./pages/ConstructionSites";
import Employees from "./pages/Employees";
import Attendance from "./pages/Attendance";
import Tasks from "./pages/Tasks";
import Payroll from "./pages/Payroll";
import JobCategories from "./pages/JobCategories";
import Payments from "./pages/Payments";
import Reports from "./pages/Reports";

import SetEmployeePassword from "./pages/SetEmployeePassword";
import RegisterEmployee from "./pages/RegisterEmployee";
import PendingEmployeeRegistrations from "./pages/PendingEmployeeRegistrations";
import EmployeePortal from "./pages/EmployeePortal";

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>

          {/* Default landing page */}
          <Route
            path="/"
            element={<Navigate to="/login" replace />}
          />

          {/* Public routes */}
          <Route path="/login" element={<Login />} />

          <Route
            path="/register-employee"
            element={<RegisterEmployee />}
          />

          <Route
            path="/set-password/:uid/:token"
            element={<SetEmployeePassword />}
          />

          {/* Protected routes */}

{/* Protected employee routes */}
<Route element={<ProtectedRoute allowedRoles={["EMPLOYEE"]} />}>
  <Route
    path="/employee-portal"
    element={<EmployeePortal />}
  />
</Route>

{/* Protected management routes */}
<Route element={<ProtectedRoute allowedRoles={["MANAGEMENT", "ADMIN"]} />}>
  <Route element={<DashboardLayout />}>

    <Route path="/dashboard" element={<Dashboard />} />

    <Route path="/companies" element={<Companies />} />
    <Route path="/projects" element={<Projects />} />
    <Route path="/sites" element={<ConstructionSites />} />
    <Route path="/employees" element={<Employees />} />
    <Route path="/job-categories" element={<JobCategories />} />
    <Route path="/attendance" element={<Attendance />} />
    <Route path="/tasks" element={<Tasks />} />
    <Route path="/payroll" element={<Payroll />} />
    <Route path="/payments" element={<Payments />} />
    <Route path="/reports" element={<Reports />} />
    <Route path="/performance" element={<ModulePage />} />

    <Route
      path="/pending-registrations"
      element={<PendingEmployeeRegistrations />}
    />

  </Route>
</Route>


          {/* Unknown routes */}
          <Route
            path="*"
            element={<Navigate to="/login" replace />}
          />

        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
