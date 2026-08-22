import { useNavigate } from "react-router-dom";
import { useState, useEffect, useMemo } from "react";
import { formatClassLabel } from "../utils/classLevels";
import API from "../services/api";
import "../Styles/Calendar.css";
import StudentSidebar from "../components/StudentSlidebar";
import StudentTopBar from "../components/StudentTopBar";

import React from "react";
import {
  Clock,
  CheckCircleFill,
  ChevronLeft,
  ChevronRight,
  ChevronBarLeft,
  ChevronBarRight,
  ArrowRight,
  GraphUp,
  Book,
  People,
  ExclamationTriangleFill,
  CreditCard2Front,
} from "react-bootstrap-icons";

// ---- Brand tokens (Guru Online Institute) ----
const BRAND = {
  primary: "#FF9204",       // orange
  primaryLight: "#FFB648",
  primarySoft: "rgba(255, 146, 4, 0.1)",
  navy: "#001845",          // deep navy
  navySoft: "rgba(0, 24, 69, 0.06)",
  bg: "#F8FAFC",
  white: "#FFFFFF",
  success: "#10b981",
  danger: "#ef4444",
  info: "#0ea5e9",
};

// "14:30" -> "02:30 PM" — matches the AM/PM time style the page already used.
function formatTime(t) {
  if (!t) return "";
  const [h, m] = String(t).split(":").map(Number);
  if (Number.isNaN(h)) return t;
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, "0")}:${String(m || 0).padStart(2, "0")} ${period}`;
}

const pad2 = (n) => String(n).padStart(2, "0");

function StudentDashboard() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [student, setStudent] = useState({
    fullName: "",
    profileImage: "",
  });
  const today = new Date();
  const [viewDate, setViewDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(today.getDate());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState({
    totalEnrolledCourses: 0,
    classesToday: 0,
    liveClasses: 0,
    upcomingClasses: 0,
  });
  const [todaysClasses, setTodaysClasses] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  // Payment Summary — the payment system is per course, not per student
  // (a student can be Active on one subject and Expired/Pending on
  // another), so this is the real per-course list from
  // GET /api/payment/course-status/:studentId (paymentAccessService.js),
  // tallied below for the summary card. There is no single global status
  // anymore — My Courses is where each course's own status/actions live.
  const [courseStatuses, setCourseStatuses] = useState([]);
  // Keyed by "YYYY-MM-DD" -> array of that day's real scheduled classes,
  // sourced from the same endpoint MyTimetable.js already uses.
  const [eventsByDay, setEventsByDay] = useState({});

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadProfile();
    loadDashboard();
    loadTimetable();
    loadCourseStatuses();
  }, []);

  const loadProfile = async () => {
    try {
      const email = localStorage.getItem("email");
      const res = await API.get(`/profile/${email}`);
      setStudent(res.data.data);
    } catch (error) {
      console.log(error);
    }
  };

  const loadDashboard = async () => {
    setLoading(true);
    setError("");
    try {
      const userId = localStorage.getItem("userId");
      const [dashRes, subsRes] = await Promise.all([
        API.get(`/dashboard/student/${userId}`),
        // Opts out of the global payment-expired redirect (see api.js) —
        // this is only feeding the "Lessons Completed" stat card, not a
        // protected action, and the Monthly Payment widget below already
        // shows the real status inline instead of yanking the page away.
        API.get(`/submissions/student/${userId}`, { skipPaymentRedirect: true }).catch(() => ({ data: [] })),
      ]);
      const data = dashRes.data?.data;
      setSummary({
        totalEnrolledCourses: data.totalEnrolledCourses,
        classesToday: data.classesToday,
        liveClasses: data.liveClasses,
        upcomingClasses: data.upcomingClasses,
      });
      setTodaysClasses(data.todaysTimetable || []);
      setSubmissions(subsRes.data || []);
    } catch (err) {
      console.log(err);
      setError(err.response?.data?.message || "Unable to load the dashboard right now.");
    } finally {
      setLoading(false);
    }
  };

  const loadCourseStatuses = async () => {
    try {
      const userId = localStorage.getItem("userId");
      const res = await API.get(`/payment/course-status/${userId}`, { skipPaymentRedirect: true });
      setCourseStatuses(res.data?.data || []);
    } catch (err) {
      console.log(err);
    }
  };

  // Real upcoming schedule, grouped by date — same source MyTimetable.js
  // reads from (GET /api/my-timetable/:email), just grouped for the
  // calendar instead of listed flat. Only today-and-forward sessions
  // exist here (that endpoint's own scope), so past months show no dots.
  const loadTimetable = async () => {
    try {
      const email = localStorage.getItem("email");
      const res = await API.get(`/my-timetable/${email}`);
      const grouped = {};
      (res.data || []).forEach((item) => {
        if (!grouped[item.date]) grouped[item.date] = [];
        grouped[item.date].push(item);
      });
      setEventsByDay(grouped);
    } catch (err) {
      console.log(err);
    }
  };

  const todayDate = today.toLocaleString("default", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Same percentage formula StudentResult.js (the Results page) already
  // uses, so the numbers on this card match what's shown after clicking
  // through — not a second, diverging calculation.
  const getPercent = (result) => {
    const total = result.quiz?.totalMarks;
    if (total && total > 0) {
      return Math.round((result.score / total) * 100);
    }
    if (result.answers && result.answers.length > 0) {
      const correct = result.answers.filter((a) => a.selectedAnswer === a.correctAnswer).length;
      return Math.round((correct / result.answers.length) * 100);
    }
    return 0;
  };

  const resultStats = useMemo(() => {
    const total = submissions.length;
    const percents = submissions.map(getPercent);
    const average = total > 0 ? Math.round(percents.reduce((a, b) => a + b, 0) / total) : 0;
    const best = total > 0 ? Math.max(...percents) : 0;
    return { total, average, best };
  }, [submissions]);

  // Payment Summary — a plain tally of the already-computed per-course
  // statuses above, not a second status calculation. "Rejected" isn't
  // part of this summary's own 4 numbers (Total/Active/Pending/Expired)
  // but is still visible per-course on My Courses.
  const paymentSummary = useMemo(() => {
    const active = courseStatuses.filter((c) => c.status === "Active").length;
    const pending = courseStatuses.filter((c) => c.status === "Pending Verification").length;
    const expired = courseStatuses.filter((c) => c.status === "Expired").length;
    return { total: courseStatuses.length, active, pending, expired };
  }, [courseStatuses]);

  // Stats Data — brand-driven icon colors. No lesson/study-material model
  // exists anywhere in this codebase (same gap noted on the backend
  // dashboard endpoint), so "Lessons Completed" uses the real count of
  // completed quizzes — the closest genuine equivalent, and the same
  // number the Results page itself leads with. "Overall Progress" is the
  // average quiz score, likewise mirroring the Results page's own stat.
  const STATS = [
    {
      label: "Enrolled Courses",
      value: String(summary.totalEnrolledCourses),
      change: "Active enrollments",
      icon: Book,
      color: BRAND.primary,
      rgb: "255, 146, 4",
      path: "/mycourses",
    },
    {
      label: "Lessons Completed",
      value: String(resultStats.total),
      change: "Quizzes completed",
      icon: CheckCircleFill,
      color: BRAND.navy,
      rgb: "0, 24, 69",
      path: "/results",
    },
    {
      label: "Overall Progress",
      value: `${resultStats.average}%`,
      change: `Best: ${resultStats.best}%`,
      icon: GraphUp,
      color: BRAND.success,
      rgb: "16, 185, 129",
      path: "/results",
    },
    {
      label: "Classes Today",
      value: String(summary.classesToday),
      change: `${summary.liveClasses} live now`,
      icon: Clock,
      color: BRAND.info,
      rgb: "14, 165, 233",
      path: "/my-timetable",
    },
  ];

  const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

  // CALENDAR FUNCTIONS
  function buildMonthGrid(year, month) {
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const cells = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      cells.push({ day: daysInPrevMonth - i, current: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ day: d, current: true });
    }
    while (cells.length % 7 !== 0 || cells.length < 35) {
      cells.push({ day: cells.length - (startOffset + daysInMonth) + 1, current: false });
    }
    return cells;
  }

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthLabel = viewDate.toLocaleString("en-US", { month: "long", year: "numeric" });
  const grid = useMemo(() => buildMonthGrid(year, month), [year, month]);

  const goMonth = (delta) => setViewDate(new Date(year, month + delta, 1));
  const goYear = (delta) => setViewDate(new Date(year + delta, month, 1));

  const isToday = (day, current) =>
    current && day === today.getDate() && month === today.getMonth() && year === today.getFullYear();

  const dateStrFor = (day) => `${year}-${pad2(month + 1)}-${pad2(day)}`;
  const selectedEvents = eventsByDay[dateStrFor(selectedDay)] || [];

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden", background: BRAND.bg }}>
      <StudentSidebar />

      <div
        className="flex-grow-1"
        style={{
          background: darkMode
            ? "linear-gradient(145deg, #00081a 0%, #001845 100%)"
            : `linear-gradient(145deg, ${BRAND.bg} 0%, #eef2f7 100%)`,
          minHeight: "100vh",
          overflowY: "auto",
          height: "100vh",
        }}
      >
        <div className="px-5">
          <StudentTopBar
            darkMode={darkMode}
            student={student}
            title="Dashboard"
            subtitle={`Here's your learning summary for ${todayDate}`}
          />
        </div>

        <div className="px-5 pt-4 pb-4">
        {error && (
          <div className="alert alert-danger d-flex align-items-center gap-2 mb-4" role="alert">
            <ExclamationTriangleFill size={16} />
            {error}
          </div>
        )}

        {/* Stats Cards - Premium Grid */}
        <div className="row g-3 mb-4">
          {STATS.map((stat, index) => (
            <div className="col-lg-3 col-md-6" key={index}>
              <div
                role="button"
                onClick={() => navigate(stat.path)}
                className="rounded-4 p-4"
                style={{
                  background: darkMode ? "rgba(255,255,255,0.03)" : BRAND.white,
                  backdropFilter: "blur(20px)",
                  WebkitBackdropFilter: "blur(20px)",
                  border: `1px solid ${darkMode ? "rgba(255,255,255,0.06)" : "rgba(0,24,69,0.06)"}`,
                  transition: "all 0.3s ease",
                  cursor: "pointer",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = "translateY(-4px)";
                  e.currentTarget.style.boxShadow = "0 12px 40px rgba(0,24,69,0.10)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "none";
                }}
              >
                <div className="d-flex align-items-center gap-3">
                  <div
                    style={{
                      width: "48px",
                      height: "48px",
                      borderRadius: "14px",
                      background: `rgba(${stat.rgb}, 0.1)`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <stat.icon size={20} color={stat.color} />
                  </div>
                  <div>
                    <p style={{
                      color: darkMode ? "#a0aec0" : "#718096",
                      fontSize: "12px",
                      fontWeight: "500",
                      margin: 0,
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                    }}>
                      {stat.label}
                    </p>
                    <h3 style={{
                      fontSize: "24px",
                      fontWeight: "700",
                      color: darkMode ? BRAND.white : BRAND.navy,
                      margin: 0,
                      letterSpacing: "-0.5px",
                    }}>
                      {stat.value}
                    </h3>
                    <p style={{
                      color: BRAND.success,
                      fontSize: "11px",
                      fontWeight: "500",
                      margin: 0,
                    }}>
                      {stat.change}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Payment Summary — the payment system is per course, so this is a
        tally across all enrolled classes, not one combined status. Each
        course's own badge/actions live on My Courses. */}
        <div
          className="rounded-4 p-4 mb-4"
          style={{
            background: darkMode ? "rgba(255,255,255,0.03)" : BRAND.white,
            backdropFilter: "blur(20px)",
            WebkitBackdropFilter: "blur(20px)",
            border: `1px solid ${darkMode ? "rgba(255,255,255,0.06)" : "rgba(0,24,69,0.06)"}`,
          }}
        >
          <div className="d-flex align-items-center justify-content-between flex-wrap gap-3 mb-3">
            <div className="d-flex align-items-center gap-3">
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "14px",
                  background: "rgba(255, 146, 4, 0.1)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <CreditCard2Front size={20} color={BRAND.primary} />
              </div>
              <div>
                <div style={{ fontSize: "14px", fontWeight: "700", color: darkMode ? BRAND.white : BRAND.navy }}>
                  Payment Summary
                </div>
                <div style={{ fontSize: "12px", color: darkMode ? "#a0aec0" : "#718096" }}>
                  Your payment status across all enrolled classes
                </div>
              </div>
            </div>

            <span
              role="button"
              onClick={() => navigate("/mycourses")}
              className="d-flex align-items-center gap-1"
              style={{ fontSize: "12px", color: BRAND.primary, fontWeight: "600", cursor: "pointer" }}
            >
              View My Courses
              <ArrowRight size={13} />
            </span>
          </div>

          <div className="row g-3">
            {[
              { label: "Total Classes", value: paymentSummary.total, color: darkMode ? BRAND.white : BRAND.navy },
              { label: "Active", value: paymentSummary.active, color: "#10b981" },
              { label: "Pending", value: paymentSummary.pending, color: "#f59e0b" },
              { label: "Expired", value: paymentSummary.expired, color: "#ef4444" },
            ].map((tile) => (
              <div className="col-6 col-md-3" key={tile.label}>
                <div
                  className="rounded-3 text-center py-3"
                  style={{ background: darkMode ? "rgba(255,255,255,0.03)" : BRAND.navySoft }}
                >
                  <div style={{ fontSize: "22px", fontWeight: "800", color: tile.color }}>{tile.value}</div>
                  <div style={{ fontSize: "11px", color: darkMode ? "#a0aec0" : "#718096" }}>{tile.label}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* My Teachers quick link */}
        <div
          className="rounded-4 p-4 mb-4 d-flex align-items-center justify-content-between"
          style={{
            background: darkMode ? "rgba(255,255,255,0.03)" : BRAND.white,
            backdropFilter: "blur(20px)",
            WebkitBackdropFilter: "blur(20px)",
            border: `1px solid ${darkMode ? "rgba(255,255,255,0.06)" : "rgba(0,24,69,0.06)"}`,
            cursor: "pointer",
            transition: "all 0.2s ease",
          }}
          onClick={() => navigate("/student-teachers")}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "translateY(-2px)";
            e.currentTarget.style.boxShadow = "0 12px 40px rgba(0,24,69,0.10)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "translateY(0)";
            e.currentTarget.style.boxShadow = "none";
          }}
        >
          <div className="d-flex align-items-center gap-3">
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "14px",
                background: "rgba(255, 146, 4, 0.1)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <People size={20} color={BRAND.primary} />
            </div>
            <div>
              <div style={{ fontSize: "14px", fontWeight: "700", color: darkMode ? BRAND.white : BRAND.navy }}>
                My Teachers
              </div>
              <div style={{ fontSize: "12px", color: darkMode ? "#a0aec0" : "#718096" }}>
                View the teachers you're enrolled with
              </div>
            </div>
          </div>
          <ArrowRight size={16} color={BRAND.primary} />
        </div>

        {/* Two Column Layout - Premium Cards */}
        <div className="row g-4">
          {/* Left: Today's Classes */}
          <div className="col-lg-5">
            <div
              className="rounded-4 p-4 h-100"
              style={{
                background: darkMode ? "rgba(255,255,255,0.03)" : BRAND.white,
                backdropFilter: "blur(20px)",
                WebkitBackdropFilter: "blur(20px)",
                border: `1px solid ${darkMode ? "rgba(255,255,255,0.06)" : "rgba(0,24,69,0.06)"}`,
              }}
            >
              <div className="d-flex justify-content-between align-items-center mb-4">
                <h5 style={{
                  fontSize: "16px",
                  fontWeight: "700",
                  color: darkMode ? BRAND.white : BRAND.navy,
                  margin: 0,
                }}>
                  Today's Classes
                </h5>
                <span
                  role="button"
                  onClick={() => navigate("/my-timetable")}
                  style={{
                    fontSize: "12px",
                    color: BRAND.primary,
                    fontWeight: "600",
                    cursor: "pointer",
                  }}>
                  View All
                </span>
              </div>

              {/* Scrolls within the panel once there are more classes than
                  fit, instead of stretching the card past the calendar beside
                  it. og-scroll is the shared thin scrollbar (index.css). */}
              <div
                className={`og-scroll${darkMode ? " og-scroll-dark" : ""}`}
                style={{ maxHeight: 360, overflowY: "auto", paddingRight: 4 }}
              >
              {loading ? (
                <div style={{ fontSize: "13px", color: darkMode ? "#a0aec0" : "#718096" }}>Loading...</div>
              ) : todaysClasses.length === 0 ? (
                <div style={{ fontSize: "13px", color: darkMode ? "#a0aec0" : "#718096" }} className="text-center py-3">
                  No classes scheduled for today.
                </div>
              ) : (
                todaysClasses.map((cls, index) => (
                <div
                  key={cls.sessionId || index}
                  onClick={() => navigate("/my-timetable")}
                  style={{
                    padding: "14px 16px",
                    borderRadius: "12px",
                    marginBottom: "12px",
                    background: darkMode ? "rgba(255,255,255,0.03)" : BRAND.navySoft,
                    border: `1px solid ${darkMode ? "rgba(255,255,255,0.05)" : "rgba(0,24,69,0.05)"}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    transition: "all 0.2s ease",
                    cursor: "pointer",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = BRAND.primary;
                    e.currentTarget.style.transform = "translateX(4px)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = darkMode ? "rgba(255,255,255,0.05)" : "rgba(0,24,69,0.05)";
                    e.currentTarget.style.transform = "translateX(0)";
                  }}
                >
                  <div className="d-flex align-items-center gap-3">
                    <div style={{ minWidth: "88px" }}>
                      <span style={{
                        fontSize: "11px",
                        fontWeight: "600",
                        color: darkMode ? "#a0aec0" : "#718096",
                      }}>
                        {formatTime(cls.startTime)} - {formatTime(cls.endTime)}
                      </span>
                    </div>
                    <div>
                      <div style={{
                        fontWeight: "600",
                        fontSize: "14px",
                        color: darkMode ? BRAND.white : BRAND.navy,
                      }}>
                        {cls.subject}
                      </div>
                      <div style={{
                        fontSize: "12px",
                        color: darkMode ? "#718096" : "#a0aec0",
                      }}>
                        {/* Was `Grade {cls.grade}`, which produced
                            "Grade 2027 A/L Batch" for A/L classes and
                            "Grade Grade 9" for the doubled values in the
                            course data. */}
                        {cls.teacher} • {formatClassLabel(cls.grade, cls.classType)}
                      </div>
                    </div>
                  </div>
                  {cls.status === "Completed" && (
                    <span style={{ color: BRAND.success, fontSize: "12px", fontWeight: "600" }}>
                      ✓ Completed
                    </span>
                  )}
                  {cls.status === "Live" && (
                    <span style={{
                      color: BRAND.danger,
                      fontSize: "12px",
                      fontWeight: "600",
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                    }}>
                      <span style={{
                        width: "6px",
                        height: "6px",
                        borderRadius: "50%",
                        background: BRAND.danger,
                        animation: "pulse 1.5s ease-in-out infinite",
                      }} />
                      Live
                    </span>
                  )}
                  {cls.status === "Upcoming" && (
                    <span style={{ color: BRAND.primary, fontSize: "12px", fontWeight: "600" }}>
                      Upcoming
                    </span>
                  )}
                  {cls.status === "Cancelled" && (
                    <span style={{ color: darkMode ? "#a0aec0" : "#718096", fontSize: "12px", fontWeight: "600" }}>
                      Cancelled
                    </span>
                  )}
                </div>
                ))
              )}
              </div>
            </div>
          </div>

          {/* Right: Calendar */}
          <div className="col-lg-7">
            <div
              className="rounded-4 p-4"
              style={{
                background: darkMode ? "rgba(255,255,255,0.03)" : BRAND.white,
                backdropFilter: "blur(20px)",
                WebkitBackdropFilter: "blur(20px)",
                border: `1px solid ${darkMode ? "rgba(255,255,255,0.06)" : "rgba(0,24,69,0.06)"}`,
              }}
            >
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 style={{
                  fontSize: "16px",
                  fontWeight: "700",
                  color: darkMode ? BRAND.white : BRAND.navy,
                  margin: 0,
                }}>
                  {monthLabel}
                </h5>
                <span style={{
                  fontSize: "12px",
                  color: darkMode ? "#718096" : "#a0aec0",
                  background: darkMode ? "rgba(255,255,255,0.05)" : "rgba(0,24,69,0.04)",
                  padding: "4px 14px",
                  borderRadius: "20px",
                }}>
                  📅 {todayDate}
                </span>
              </div>

              {/* Calendar Navigation */}
              <div
                className="d-flex justify-content-between align-items-center rounded-3 px-3 py-2 mb-3"
                style={{
                  background: darkMode ? "rgba(255,255,255,0.05)" : "rgba(0,24,69,0.03)",
                }}
              >
                <div className="d-flex gap-1">
                  <button
                    onClick={() => goYear(-1)}
                    style={{
                      padding: "4px 8px",
                      borderRadius: "8px",
                      border: "none",
                      background: "transparent",
                      color: darkMode ? "#a0aec0" : "#4a5568",
                      cursor: "pointer",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = darkMode ? "rgba(255,255,255,0.1)" : "rgba(0,24,69,0.05)"}
                    onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                  >
                    <ChevronBarLeft size={14} />
                  </button>
                  <button
                    onClick={() => goMonth(-1)}
                    style={{
                      padding: "4px 8px",
                      borderRadius: "8px",
                      border: "none",
                      background: "transparent",
                      color: darkMode ? "#a0aec0" : "#4a5568",
                      cursor: "pointer",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = darkMode ? "rgba(255,255,255,0.1)" : "rgba(0,24,69,0.05)"}
                    onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                  >
                    <ChevronLeft size={14} />
                  </button>
                </div>
                <span style={{ fontSize: "14px", fontWeight: "600", color: darkMode ? BRAND.white : BRAND.navy }}>
                  {monthLabel}
                </span>
                <div className="d-flex gap-1">
                  <button
                    onClick={() => goMonth(1)}
                    style={{
                      padding: "4px 8px",
                      borderRadius: "8px",
                      border: "none",
                      background: "transparent",
                      color: darkMode ? "#a0aec0" : "#4a5568",
                      cursor: "pointer",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = darkMode ? "rgba(255,255,255,0.1)" : "rgba(0,24,69,0.05)"}
                    onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                  >
                    <ChevronRight size={14} />
                  </button>
                  <button
                    onClick={() => goYear(1)}
                    style={{
                      padding: "4px 8px",
                      borderRadius: "8px",
                      border: "none",
                      background: "transparent",
                      color: darkMode ? "#a0aec0" : "#4a5568",
                      cursor: "pointer",
                      transition: "all 0.2s",
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.background = darkMode ? "rgba(255,255,255,0.1)" : "rgba(0,24,69,0.05)"}
                    onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                  >
                    <ChevronBarRight size={14} />
                  </button>
                </div>
              </div>

              {/* Weekday Headers */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(7, 1fr)",
                  gap: "4px",
                  textAlign: "center",
                  fontSize: "10px",
                  fontWeight: "600",
                  color: darkMode ? "#718096" : "#a0aec0",
                  letterSpacing: "0.5px",
                  marginBottom: "4px",
                }}
              >
                {WEEKDAYS.map((d) => (
                  <div key={d} className="py-1">{d}</div>
                ))}
              </div>

              {/* Calendar Grid */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(7, 1fr)",
                  gap: "4px",
                }}
              >
                {grid.map((cell, idx) => {
                  const isWeekend = idx % 7 >= 5;
                  const events = cell.current ? eventsByDay[dateStrFor(cell.day)] : null;
                  const selected = cell.current && cell.day === selectedDay;
                  const todayCell = isToday(cell.day, cell.current);

                  return (
                    <button
                      key={idx}
                      disabled={!cell.current}
                      onClick={() => setSelectedDay(cell.day)}
                      style={{
                        height: "48px",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: "10px",
                        background: !cell.current
                          ? "transparent"
                          : todayCell
                          ? `linear-gradient(135deg, ${BRAND.primary} 0%, ${BRAND.primaryLight} 100%)`
                          : selected
                          ? darkMode ? "rgba(255,255,255,0.1)" : BRAND.primarySoft
                          : "transparent",
                        color: !cell.current
                          ? darkMode ? "rgba(255,255,255,0.2)" : "rgba(0,24,69,0.15)"
                          : todayCell
                          ? BRAND.white
                          : selected
                          ? darkMode ? BRAND.white : BRAND.primary
                          : isWeekend
                          ? darkMode ? "#f87171" : "#ef4444"
                          : darkMode ? "#a0aec0" : BRAND.navy,
                        fontWeight: todayCell || selected ? "700" : "400",
                        fontSize: "13px",
                        transition: "all 0.2s ease",
                        cursor: cell.current ? "pointer" : "default",
                        border: selected && !todayCell
                          ? `2px solid ${darkMode ? "rgba(255,255,255,0.2)" : BRAND.primary}`
                          : "none",
                        boxShadow: todayCell ? "0 4px 20px rgba(255,146,4,0.35)" : "none",
                      }}
                      onMouseEnter={(e) => {
                        if (cell.current && !todayCell && !selected) {
                          e.currentTarget.style.background = darkMode ? "rgba(255,255,255,0.05)" : "rgba(0,24,69,0.03)";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (cell.current && !todayCell && !selected) {
                          e.currentTarget.style.background = "transparent";
                        }
                      }}
                    >
                      <span>{cell.day}</span>
                      {events && (
                        <span style={{ display: "flex", gap: "2px", marginTop: "1px" }}>
                          {events.slice(0, 3).map((_, i) => (
                            <span
                              key={i}
                              style={{
                                width: "4px",
                                height: "4px",
                                borderRadius: "50%",
                                background: todayCell ? BRAND.white : BRAND.primary,
                                opacity: todayCell ? 0.8 : 0.6,
                              }}
                            />
                          ))}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Selected Day Detail */}
              <div
                className="mt-3 rounded-3 p-3"
                style={{
                  border: `1px solid ${darkMode ? "rgba(255,255,255,0.06)" : "rgba(0,24,69,0.06)"}`,
                  background: darkMode ? "rgba(255,255,255,0.02)" : "rgba(0,24,69,0.015)",
                }}
              >
                <div style={{
                  fontSize: "11px",
                  fontWeight: "500",
                  color: darkMode ? "#718096" : "#a0aec0",
                  marginBottom: "6px",
                }}>
                  Schedule for {monthLabel.split(" ")[0]} {selectedDay}
                </div>
                {selectedEvents.length > 0 ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                    {selectedEvents.map((ev, i) => (
                      <span
                        key={ev.sessionId || i}
                        role="button"
                        onClick={() => navigate("/my-timetable")}
                        style={{
                          padding: "4px 14px",
                          borderRadius: "20px",
                          background: darkMode ? "rgba(255,255,255,0.05)" : BRAND.primarySoft,
                          color: darkMode ? "#a0aec0" : BRAND.primary,
                          border: `1px solid ${darkMode ? "rgba(255,255,255,0.06)" : "rgba(255,146,4,0.2)"}`,
                          fontSize: "12px",
                          fontWeight: "500",
                          cursor: "pointer",
                        }}
                      >
                        {ev.subject} • {formatTime(ev.startTime)}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div style={{
                    fontSize: "12px",
                    color: darkMode ? "#718096" : "#a0aec0",
                  }}>
                    No classes scheduled.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        </div>
      </div>

      {/* Pulse Animation */}
      <style>
        {`
          @keyframes pulse {
            0% { opacity: 1; transform: scale(1); }
            50% { opacity: 0.5; transform: scale(0.8); }
            100% { opacity: 1; transform: scale(1); }
          }
        `}
      </style>
    </div>
  );
}

export default StudentDashboard;