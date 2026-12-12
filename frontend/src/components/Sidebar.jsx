
import { NavLink } from "react-router-dom";
import {
  FaTachometerAlt,
  FaBuilding,
  FaProjectDiagram,
  FaMapMarkerAlt,
  FaUsers,
  FaTags,
  FaCalendarCheck,
  FaTasks,
  FaMoneyBillWave,
  FaCreditCard,
  FaChartBar,
  FaStar,
  FaTimes,
  FaUserCheck,
} from "react-icons/fa";

const navigation = [
  { title: "Dashboard", path: "/dashboard", icon: FaTachometerAlt },
  { title: "Companies", path: "/companies", icon: FaBuilding },
  { title: "Projects", path: "/projects", icon: FaProjectDiagram },
  { title: "Construction Sites", path: "/sites", icon: FaMapMarkerAlt },
  { title: "Employees", path: "/employees", icon: FaUsers },
  { title: "Job Categories", path: "/job-categories", icon: FaTags },
  { title: "Attendance", path: "/attendance", icon: FaCalendarCheck },
  { title: "Tasks", path: "/tasks", icon: FaTasks },
  { title: "Payroll", path: "/payroll", icon: FaMoneyBillWave },
  { title: "Payments", path: "/payments", icon: FaCreditCard },
  { title: "Reports", path: "/reports", icon: FaChartBar },
  { title: "Performance", path: "/performance", icon: FaStar },
  {
    title: "Pending Registrations",
    path: "/pending-registrations",
    icon: FaUserCheck
  }
];

export default function Sidebar({ open, onClose }) {
  return (
    <>
      <div
        className={`sidebar-overlay ${open ? "show" : ""}`}
        onClick={onClose}
      />

      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <FaBuilding className="me-2" />
          SITE MANAGER
          <button
            className="sidebar-close"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <FaTimes />
          </button>
        </div>

        <div className="sidebar-section">MAIN MENU</div>

        <nav className="sidebar-nav">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/dashboard"}
                onClick={onClose}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "active" : ""}`
                }
              >
                <Icon />
                <span>{item.title}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <span>Construction Management</span>
          <small>Version 1.0</small>
        </div>
      </aside>
    </>
  );
}
