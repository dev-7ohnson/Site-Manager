
import { FaBars, FaSignOutAlt } from "react-icons/fa";
import { useAuth } from "../context/AuthContext";

export default function Topbar({ onMenuClick }) {
  const { logout } = useAuth();

  return (
    <header className="topbar">
      <button
        className="menu-toggle"
        onClick={onMenuClick}
        aria-label="Open navigation"
      >
        <FaBars />
      </button>

      <div className="topbar-title">
        <span>Management Portal</span>
      </div>

      <button
        className="btn btn-outline-danger btn-sm"
        onClick={logout}
      >
        <FaSignOutAlt className="me-2" />
        Logout
      </button>
    </header>
  );
}
