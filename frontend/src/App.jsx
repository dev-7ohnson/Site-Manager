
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



function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route element={<ProtectedRoute />}>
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

            </Route>
          </Route>

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
