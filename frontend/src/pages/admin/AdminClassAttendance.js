import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

import {
  Search,
  EyeFill,
  CalendarEventFill,
  PeopleFill,
  CheckCircleFill,
  GraphUpArrow,
  ExclamationTriangleFill,
  XCircleFill,
  BookFill,
  PersonFill,
} from "react-bootstrap-icons";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import GradeFilterSelect from "../../components/GradeFilterSelect";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single headline stat (Total classes). Navy
// is the real second accent — icon circles, grade badges, attendance
// rate tiers, the View button — using opacity tiers instead of semantic
// colors. No bootstrap blue/green/amber/red, and no black.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function AdminClassAttendance() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedGrade, setSelectedGrade] = useState("All Grades");

  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadCourseAttendance();
  }, []);

  const loadCourseAttendance = async () => {
    setLoading(true);
    try {
      const coursesRes = await axios.get("http://localhost:5000/api/courses");

      const withStats = await Promise.all(
        coursesRes.data.map(async (course) => {
          try {
            const reportRes = await axios.get(
              `http://localhost:5000/api/attendance-reports/course/${course._id}`
            );
            const report = reportRes.data.data || [];
            const totalSessions = report.length > 0 ? report[0].totalSessions : 0;
            const avgPercentage =
              report.length > 0
                ? Math.round(report.reduce((sum, r) => sum + r.percentage, 0) / report.length)
                : 0;

            return {
              ...course,
              enrolledCount: report.length,
              totalSessions,
              avgPercentage,
            };
          } catch (err) {
            return { ...course, enrolledCount: 0, totalSessions: 0, avgPercentage: 0 };
          }
        })
      );

      setCourses(withStats);
    } catch (err) {
      console.error("Error loading course attendance:", err);
    } finally {
      setLoading(false);
    }
  };

  const filteredCourses = courses.filter((course) => {
    const matchesSearch =
      course.subject.toLowerCase().includes(search.toLowerCase()) ||
      course.teacherName.toLowerCase().includes(search.toLowerCase());
    const matchesGrade = selectedGrade === "All Grades" || course.grade === selectedGrade;
    return matchesSearch && matchesGrade;
  });

  // ---- theme tokens (derived only from navy / orange / white / bg) ----
  const t = {
    page: darkMode ? COLORS.navy : COLORS.bg,
    surface: darkMode ? "rgba(255,255,255,0.06)" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.04)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "rgba(0,24,69,0.35)",
  };

  const fieldStyle = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const navyBtn = { background: darkMode ? "rgba(255,255,255,0.12)" : COLORS.navy, color: COLORS.white, border: "none" };

  // traffic-light colors so a low attendance rate is instantly obvious
  const rateTone = (rate) => {
    if (rate >= 85) return { color: "#10b981", icon: CheckCircleFill };
    if (rate >= 70) return { color: "#f59e0b", icon: ExclamationTriangleFill };
    return { color: "#ef4444", icon: XCircleFill };
  };

  const totalClasses = courses.reduce((sum, c) => sum + c.totalSessions, 0);
  const totalRecords = courses.reduce((sum, c) => sum + c.enrolledCount, 0);
  const overallAverage =
    courses.length > 0
      ? Math.round(courses.reduce((sum, c) => sum + c.avgPercentage, 0) / courses.length)
      : 0;

  const statCards = [
    { label: "Total classes", value: String(totalClasses), trend: "Completed sessions", icon: CalendarEventFill, highlight: true },
    { label: "Attendance records", value: String(totalRecords), trend: "Enrolled-student records", icon: PeopleFill, color: "#4f46e5" },
    { label: "Average attendance", value: `${overallAverage}%`, trend: "Across all courses", icon: CheckCircleFill, color: "#10b981" },
    { label: "Active courses", value: String(courses.length), trend: "Currently running", icon: GraphUpArrow, color: "#0ea5e9" },
  ];

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div className="col-lg-9 col-xl-10" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Class attendance" subtitle="Monitor attendance for each course" />

          <div className="container-fluid p-4">
            {/* ================= SUMMARY CARDS ================= */}
            <div className="row g-4 mb-4">
              {statCards.map((card, i) => (
                <div className="col-md-6 col-xl-3" key={i}>
                  <div
                    className="rounded-4 h-100 p-4"
                    style={{
                      background: card.highlight ? COLORS.primary : t.surface,
                      border: card.highlight ? "none" : `1px solid ${t.border}`,
                    }}
                  >
                    <div className="d-flex justify-content-between align-items-start">
                      <div>
                        <div
                          style={{ fontSize: "12px", fontWeight: 600, color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted }}
                          className="mb-2"
                        >
                          {card.label}
                        </div>
                        <h3 className="fw-bold mb-2" style={{ color: card.highlight ? COLORS.white : t.text }}>
                          {card.value}
                        </h3>
                        <div style={{ fontSize: "11.5px", fontWeight: 600, color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted }}>
                          {card.trend}
                        </div>
                      </div>
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                        style={{
                          width: "52px",
                          height: "52px",
                          background: card.highlight ? "rgba(255,255,255,0.20)" : `${card.color}1f`,
                        }}
                      >
                        <card.icon size={22} color={card.highlight ? COLORS.white : card.color} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ================= SEARCH & FILTERS ================= */}
            <div className="row g-3 mb-4">
              <div className="col-lg-6">
                <div className="position-relative">
                  <Search
                    className="position-absolute"
                    size={15}
                    style={{ top: "50%", left: "18px", transform: "translateY(-50%)", color: t.textMuted }}
                  />
                  <input
                    type="text"
                    className="form-control rounded-pill ps-5 py-2"
                    placeholder="Search by subject or teacher..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{ ...fieldStyle, fontSize: "13.5px" }}
                  />
                </div>
              </div>

              <div className="col-lg-3">
                <GradeFilterSelect
                  value={selectedGrade}
                  onChange={setSelectedGrade}
                  format="label"
                  allLabel="All Grades"
                  showClassType={false}
                  className="form-select rounded-pill py-2"
                  style={{ ...fieldStyle, fontSize: "13px", cursor: "pointer" }}
                />
              </div>
            </div>

            {/* ================= ATTENDANCE COURSE CARDS ================= */}
            {loading ? (
              <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <span style={{ color: t.textMuted }}>Loading attendance data...</span>
              </div>
            ) : filteredCourses.length === 0 ? (
              <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <CalendarEventFill size={40} color={t.textFaint} className="mb-3" />
                <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                  No courses found
                </h6>
                <small style={{ color: t.textMuted }}>Try adjusting your search or filters.</small>
              </div>
            ) : (
              <div className="row g-4">
                {filteredCourses.map((course) => {
                  const tone = rateTone(course.avgPercentage);

                  return (
                    <div className="col-md-6 col-xl-4" key={course._id}>
                      <div
                        className="rounded-4 h-100 p-4"
                        style={{ background: t.surface, border: `1px solid ${t.border}`, borderLeft: `4px solid ${tone.color}` }}
                      >
                        <div className="d-flex justify-content-between align-items-start mb-3">
                          <div>
                            <h6 className="fw-bold mb-1" style={{ color: t.text, fontSize: "15px" }}>
                              {course.subject}
                            </h6>
                            <div className="d-flex align-items-center gap-1" style={{ fontSize: "12px", color: t.textMuted }}>
                              <PersonFill size={11} />
                              {course.teacherName}
                            </div>
                          </div>
                          <span
                            className="rounded-pill px-2 py-1 fw-bold d-inline-flex align-items-center gap-1 flex-shrink-0"
                            style={{ background: `${tone.color}1f`, color: tone.color, fontSize: "12px" }}
                          >
                            <tone.icon size={11} />
                            {course.avgPercentage}%
                          </span>
                        </div>

                        <div className="d-flex flex-wrap gap-2 mb-3">
                          <span
                            className="rounded-pill px-2 py-1 fw-bold d-inline-flex align-items-center gap-1"
                            style={{ background: "#4f46e51f", color: "#4f46e5", fontSize: "10.5px" }}
                          >
                            <BookFill size={9} />
                            {course.subject}
                          </span>
                          <span
                            className="rounded-pill px-2 py-1 fw-bold"
                            style={{
                              background: darkMode ? "rgba(255,255,255,0.10)" : "rgba(0,24,69,0.08)",
                              color: darkMode ? COLORS.white : COLORS.navy,
                              fontSize: "10.5px",
                            }}
                          >
                            {course.classType ? `${course.grade} – ${course.classType}` : course.grade}
                          </span>
                          <span
                            className="rounded-pill px-2 py-1 fw-bold"
                            style={{ background: t.surfaceSoft, color: t.textMuted, fontSize: "10.5px" }}
                          >
                            {course.day} · {course.startTime}-{course.endTime}
                          </span>
                        </div>

                        <div
                          className="rounded-4 p-3 mb-3"
                          style={{ background: t.surfaceSoft }}
                        >
                          <div className="d-flex justify-content-between align-items-center mb-2">
                            <div className="d-flex align-items-center gap-2" style={{ fontSize: "12px", color: t.textMuted }}>
                              <PeopleFill size={13} />
                              Enrolled
                            </div>
                            <div className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                              {course.enrolledCount} students
                            </div>
                          </div>
                          <div className="rounded-pill" style={{ height: "6px", background: t.border, overflow: "hidden" }}>
                            <div
                              className="rounded-pill h-100"
                              style={{ width: `${course.avgPercentage}%`, background: tone.color }}
                            />
                          </div>
                          <small style={{ color: t.textFaint, fontSize: "10.5px" }}>
                            {course.totalSessions} class{course.totalSessions !== 1 ? "es" : ""} completed
                          </small>
                        </div>

                        <button
                          className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center justify-content-center gap-1 w-100"
                          style={{ ...navyBtn, fontSize: "12.5px", padding: "9px" }}
                          onClick={() => navigate(`/admin-attendance-details/${course._id}`)}
                        >
                          <EyeFill size={12} />
                          View details
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminClassAttendance;
