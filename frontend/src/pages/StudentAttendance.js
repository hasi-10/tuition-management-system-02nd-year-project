import React, { useState, useEffect } from "react";
import axios from "axios";
import {
  Search,
  CalendarCheckFill,
  CheckCircleFill,
  ClockHistory,
  GraphUp,
  ExclamationTriangleFill,
  PeopleFill,
} from "react-bootstrap-icons";

import StudentSidebar from "../components/StudentSlidebar";
import StudentTopBar from "../components/StudentTopBar";
import API from "../services/api";

// Status -> Bootstrap badge. Present/Left Early/Absent map onto stock
// Bootstrap classes; Late uses the brand orange since Bootstrap has no
// stock "orange" badge class.
const STATUS_BADGE = {
  Present: { className: "badge bg-success" },
  Late: { className: "badge", style: { background: "#FF9204", color: "#fff" } },
  "Left Early": { className: "badge bg-danger" },
  Absent: { className: "badge bg-secondary" },
};

const FILTERS = ["All", "Present", "Late", "Left Early", "Absent"];

function StatusBadge({ status }) {
  const cfg = STATUS_BADGE[status] || { className: "badge bg-secondary" };
  return (
    <span className={cfg.className} style={cfg.style}>
      {status}
    </span>
  );
}

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function formatTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function StudentAttendance() {
  const studentId = localStorage.getItem("userId");

  const [darkMode, setDarkMode] = useState(false);
  const [formData, setFormData] = useState({ fullName: "", profileImage: "" });

  const [records, setRecords] = useState([]);
  const [courseMap, setCourseMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  useEffect(() => {
    setDarkMode(localStorage.getItem("theme") === "dark");
    loadProfile();
    loadAttendance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadProfile = async () => {
    try {
      const email = localStorage.getItem("email");
      const res = await API.get(`/auth/profile/${email}`);
      setFormData(res.data.data);
    } catch (err) {
      console.log(err);
    }
  };

  const loadAttendance = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`http://localhost:5000/api/attendance/student/${studentId}`);
      const data = res.data?.data || [];
      setRecords(data);

      // The attendance API only returns sessionId/courseId — subject/grade/
      // classType aren't on it, so fetch each distinct course once (via the
      // existing, unrelated Course API, not an attendance endpoint) to
      // enrich the table.
      const uniqueCourseIds = [...new Set(data.map((r) => r.courseId).filter(Boolean))];
      const courseResults = await Promise.all(
        uniqueCourseIds.map((id) =>
          axios
            .get(`http://localhost:5000/api/courses/${id}`)
            .then((r) => [id, r.data])
            .catch(() => [id, null])
        )
      );
      setCourseMap(Object.fromEntries(courseResults));
    } catch (err) {
      console.log(err);
      setError(
        err.response?.data?.message ||
          "Unable to load your attendance history right now. Please try again."
      );
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  // ---- enrich each record with its course's subject/grade/classType ----
  const enriched = records.map((r) => {
    const course = (r.courseId && courseMap[r.courseId]) || {};
    return {
      ...r,
      subject: course.subject || "—",
      grade: course.grade || "—",
      classType: course.classType || null,
    };
  });

  // ---- summary counts ----
  const total = enriched.length;
  const presentCount = enriched.filter((r) => r.status === "Present").length;
  const lateCount = enriched.filter((r) => r.status === "Late").length;
  const absentCount = enriched.filter((r) => r.status === "Absent").length;
  const attendedCount = total - absentCount;
  const attendancePct = total > 0 ? Math.round((attendedCount / total) * 100) : 0;

  // ---- search + filter + sort (newest first) ----
  const visible = enriched
    .filter((r) => filter === "All" || r.status === filter)
    .filter((r) => {
      if (!search.trim()) return true;
      const term = search.trim().toLowerCase();
      return (
        r.subject.toLowerCase().includes(term) ||
        r.grade.toLowerCase().includes(term) ||
        (r.classType || "").toLowerCase().includes(term)
      );
    })
    .sort((a, b) => new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime());

  const SummaryCard = ({ icon, iconBg, iconColor, value, label }) => (
    <div className="col-6 col-md-3">
      <div className="card border-0 shadow-sm rounded-4 h-100">
        <div className="card-body d-flex align-items-center gap-3">
          <div
            className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0"
            style={{ width: 46, height: 46, background: iconBg, color: iconColor }}
          >
            {icon}
          </div>
          <div>
            <div className="fw-bold" style={{ fontSize: 24, lineHeight: 1 }}>{value}</div>
            <div className="text-muted" style={{ fontSize: 12.5 }}>{label}</div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden", background: "#F8FAFC" }}>
      <StudentSidebar />

      <div className="flex-grow-1" style={{ minHeight: "100vh", overflowY: "auto", height: "100vh" }}>
        <div className="px-5">
          <StudentTopBar
            darkMode={darkMode}
            student={formData}
            title="Attendance"
            subtitle="Your class attendance history"
          />
        </div>

        <div className="container-fluid p-4">
          {loading ? (
            <div className="text-center text-muted py-5">
              <div className="spinner-border text-primary mb-3" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="mb-0">Loading your attendance history...</p>
            </div>
          ) : error ? (
            <div className="alert alert-danger d-flex align-items-center gap-2" role="alert">
              <ExclamationTriangleFill size={16} />
              <span>{error}</span>
            </div>
          ) : (
            <>
              {/* summary cards */}
              <div className="row g-3 mb-4">
                <SummaryCard
                  icon={<CalendarCheckFill size={20} />}
                  iconBg="rgba(0,24,69,0.08)"
                  iconColor="#001845"
                  value={total}
                  label="Total Classes"
                />
                <SummaryCard
                  icon={<CheckCircleFill size={20} />}
                  iconBg="rgba(22,163,74,0.14)"
                  iconColor="#16a34a"
                  value={presentCount}
                  label="Present"
                />
                <SummaryCard
                  icon={<ClockHistory size={20} />}
                  iconBg="rgba(255,146,4,0.14)"
                  iconColor="#FF9204"
                  value={lateCount}
                  label="Late"
                />
                <SummaryCard
                  icon={<GraphUp size={20} />}
                  iconBg="rgba(99,102,241,0.14)"
                  iconColor="#6366f1"
                  value={`${attendancePct}%`}
                  label="Attendance Percentage"
                />
              </div>

              {/* table card */}
              <div className="card border-0 shadow-sm rounded-4">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3">
                    <h5 className="fw-bold mb-0">Attendance History</h5>

                    <div className="d-flex align-items-center gap-2 flex-wrap">
                      <div className="btn-group" role="group">
                        {FILTERS.map((f) => (
                          <button
                            key={f}
                            type="button"
                            className={`btn btn-sm ${filter === f ? "btn-primary" : "btn-outline-secondary"}`}
                            onClick={() => setFilter(f)}
                          >
                            {f}
                          </button>
                        ))}
                      </div>

                      <div className="input-group" style={{ maxWidth: 260 }}>
                        <span className="input-group-text bg-white">
                          <Search size={14} />
                        </span>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Search subject, grade, class type..."
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  {records.length === 0 ? (
                    <div className="text-center text-muted py-5">
                      <PeopleFill size={34} className="mb-3" style={{ opacity: 0.5 }} />
                      <p className="mb-0">No attendance records yet.</p>
                    </div>
                  ) : visible.length === 0 ? (
                    <div className="text-center text-muted py-4">
                      <p className="mb-0">No records match your search/filter.</p>
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-hover align-middle">
                        <thead>
                          <tr className="text-muted small text-uppercase">
                            <th>Subject</th>
                            <th>Grade</th>
                            <th>Class Type</th>
                            <th>Date</th>
                            <th>Join Time</th>
                            <th>Leave Time</th>
                            <th>Duration</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visible.map((r) => (
                            <tr key={r._id}>
                              <td className="fw-bold">{r.subject}</td>
                              <td>{r.grade}</td>
                              <td>{r.classType || "—"}</td>
                              <td>{formatDate(r.joinedAt)}</td>
                              <td>{formatTime(r.joinedAt)}</td>
                              <td>{formatTime(r.leftAt)}</td>
                              <td>{r.durationMinutes != null ? `${r.durationMinutes} min` : "—"}</td>
                              <td><StatusBadge status={r.status} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default StudentAttendance;
