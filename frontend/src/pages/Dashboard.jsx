
import { useEffect, useState } from "react";
import {
  FaBuilding,
  FaProjectDiagram,
  FaUsers,
  FaTasks,
  FaCalendarCheck,
  FaMoneyBillWave,
} from "react-icons/fa";

import api from "../api/axios";

const dashboardItems = [
  {
    title: "Companies",
    endpoint: "/companies/",
    icon: FaBuilding,
    color: "blue",
  },
  {
    title: "Projects",
    endpoint: "/projects/",
    icon: FaProjectDiagram,
    color: "purple",
  },
  {
    title: "Employees",
    endpoint: "/employees/",
    icon: FaUsers,
    color: "green",
  },
  {
    title: "Tasks",
    endpoint: "/tasks/",
    icon: FaTasks,
    color: "orange",
  },
  {
    title: "Attendance Records",
    endpoint: "/attendance/",
    icon: FaCalendarCheck,
    color: "teal",
  },
  {
    title: "Payroll Records",
    endpoint: "/payroll/records/",
    icon: FaMoneyBillWave,
    color: "red",
  },
];

function getCount(data) {
  if (Array.isArray(data)) return data.length;
  if (typeof data?.count === "number") return data.count;
  if (Array.isArray(data?.results)) return data.results.length;
  return 0;
}

export default function Dashboard() {
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      const results = await Promise.allSettled(
        dashboardItems.map((item) => api.get(item.endpoint))
      );

      if (!active) return;

      const updatedStats = {};

      results.forEach((result, index) => {
        const key = dashboardItems[index].title;

        updatedStats[key] =
          result.status === "fulfilled"
            ? getCount(result.value.data)
            : 0;
      });

      setStats(updatedStats);
      setLoading(false);
    }

    loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <div className="page-heading">
        <div>
          <h3>Dashboard Overview</h3>
          <p>Welcome to your construction management workspace.</p>
        </div>

        <span className="dashboard-date">
          SITE MANAGER
        </span>
      </div>

      <div className="row g-4">
        {dashboardItems.map((item) => {
          const Icon = item.icon;

          return (
            <div
              className="col-12 col-sm-6 col-xl-4"
              key={item.title}
            >
              <div className="stat-card">
                <div className={`stat-icon ${item.color}`}>
                  <Icon />
                </div>

                <div>
                  <p>{item.title}</p>
                  <h3>
                    {loading ? "..." : stats[item.title] ?? 0}
                  </h3>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="dashboard-welcome mt-4">
        <h5>Welcome to SITE MANAGER</h5>
        <p>
          Manage your construction companies, projects, sites,
          employees, tasks, attendance and payroll from one
          central platform.
        </p>
      </div>
    </div>
  );
}
