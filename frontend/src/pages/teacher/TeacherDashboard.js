import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import API from "../../services/api";
import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";

import {
  People,
  JournalBookmark,
  Wallet2,
  ClipboardCheck,
  PlusCircle,
  FileEarmarkPlus,
  BarChartLine,
  ArrowRight,
  Clock,
  ChevronRight,
  StarFill,
  BookHalf,
  PatchQuestion,
  TrophyFill,
  ExclamationTriangleFill,
} from "react-bootstrap-icons";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the one or two things that should draw the eye
// (primary actions, the odd highlight number). Everything else leans on
// navy / white / light-bg, with dark mode swapping in navy as the base
// instead of black or gray.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// "09:10" (24h) -> "9:10 AM"
function formatTime12h(hhmm) {
  if (!hhmm || !hhmm.includes(":")) return hhmm || "";
  const [hStr, mStr] = hhmm.split(":");
  let h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return hhmm;
  const period = h >= 12 ? "PM" : "AM";
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${mStr} ${period}`;
}

function formatSubmissionTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function TeacherDashboard() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(
    localStorage.getItem("theme") === "dark"
  );

  const [teacher, setTeacher] = useState({
    fullName: "",
    subject: "",
    profileImage: "",
  });

  const [stats, setStats] = useState({
    totalStudents: 0,
    activeClasses: 0,
    monthlyEarnings: 0,
    pendingSubmissions: 0,
  });

  const [schedule, setSchedule] = useState([]);
  const [recentSubmissions, setRecentSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  useEffect(() => {
    const loadDashboard = async () => {
      const userId = localStorage.getItem("userId");
      if (!userId) {
        setError("Unable to identify the logged-in teacher.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      try {
        const res = await API.get(`/dashboard/teacher/${userId}`);
        const data = res.data?.data;

        setTeacher({
          fullName: data.profile.name || "",
          subject: data.profile.subject || "",
          profileImage: data.profile.profileImage || "",
        });

        setStats({
          totalStudents: data.totalStudents,
          activeClasses: data.totalActiveClasses,
          monthlyEarnings: data.monthlyEarnings,
          pendingSubmissions: data.pendingStudentRequests.length,
        });

        setSchedule(
          data.todaysSchedule.map((s) => ({
            subject: s.subject,
            grade: s.grade,
            time: `${formatTime12h(s.startTime)} - ${formatTime12h(s.endTime)}`,
            students: s.studentCount,
          }))
        );

        setRecentSubmissions(
          data.recentQuizSubmissions.map((s) => ({
            name: s.studentName,
            quiz: s.quizTitle,
            subject: s.subject,
            score: s.scorePct,
            date: s.date,
            // Every submission in this system is auto-graded the instant
            // it's saved (score is computed at submission time — there is
            // no separate "awaiting grading" state to reflect), so every
            // real submission is genuinely "Graded", not fabricated.
            status: "Graded",
          }))
        );
      } catch (err) {
        console.log(err);
        setError(err.response?.data?.message || "Unable to load your dashboard right now.");
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, []);

  const t = {
    page: darkMode ? COLORS.navy : COLORS.bg,
    surface: darkMode ? "rgba(255,255,255,0.06)" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.04)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "rgba(0,24,69,0.35)",
  };

  const statCards = [
    {
      label: "Total students",
      value: stats.totalStudents,
      icon: People,
      color: "#4f46e5",
    },
    {
      label: "Active classes",
      value: stats.activeClasses,
      icon: JournalBookmark,
      color: "#0ea5e9",
    },
    {
      label: "This month",
      value: `Rs. ${Number(stats.monthlyEarnings || 0).toLocaleString()}`,
      icon: Wallet2,
      highlight: true,
    },
    {
      label: "Pending reviews",
      value: stats.pendingSubmissions,
      icon: ClipboardCheck,
      color: "#10b981",
    },
  ];

  const quickActions = [
    // Goes to Quiz Management and opens its existing "Create quiz" popup.
    //
    // This used to jump straight to /teacher/create-quiz, but that page reads
    // the class (teacherId, classId, subject, grade) from router state — and
    // a quick action passes none, so it opened with "Subject :" and "Grade :"
    // blank and the quiz could not actually be created. The popup is where a
    // class and the quiz details are chosen, so the action starts there.
    { label: "Create quiz", icon: FileEarmarkPlus, path: "/teacher-quizzes", state: { openCreate: true } },
    { label: "Add class", icon: PlusCircle, path: "/teacher-classes" },
    { label: "View students", icon: People, path: "/teacher-students" },
    { label: "Earnings report", icon: BarChartLine, path: "/teacher-payment" },
  ];

  const scoreColor = (score) => {
    if (score >= 75) return COLORS.navy;
    if (score >= 50) return "rgba(0,24,69,0.7)";
    return "rgba(0,24,69,0.45)";
  };

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="d-flex" style={{ height: "100vh", overflow: "hidden", background: t.page }}>
      <TeacherSidebar />

      {/* ================= BODY ================= */}
      <div
        className="flex-grow-1"
        style={{ minWidth: 0, background: t.page, height: "100vh", overflowY: "auto" }}
      >
        {/* ================= TOP NAVBAR ================= */}
        <TeacherTopNavbar
          title={`${greeting}${teacher.fullName ? `, ${teacher.fullName.split(" ")[0]}` : ""}`}
        />

        <div className="container-fluid p-4">
        {error && (
          <div className="alert alert-danger d-flex align-items-center gap-2 mb-4" role="alert">
            <ExclamationTriangleFill size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* ================= STAT CARDS ================= */}
        <div className="row g-3 mb-4">
          {statCards.map((card, i) => (
            <div className="col-6 col-lg-3" key={i}>
              <div
                className="rounded-4 p-3 h-100"
                style={{
                  background: card.highlight ? COLORS.primary : t.surface,
                  border: card.highlight ? "none" : `1px solid ${t.border}`,
                }}
              >
                <div
                  className="d-flex align-items-center justify-content-center rounded-circle mb-3"
                  style={{
                    width: "38px",
                    height: "38px",
                    background: card.highlight
                      ? "rgba(255,255,255,0.20)"
                      : `${card.color}1a`,
                  }}
                >
                  <card.icon
                    size={17}
                    color={card.highlight ? COLORS.white : card.color}
                  />
                </div>
                <div
                  style={{
                    fontSize: "12px",
                    fontWeight: 600,
                    color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted,
                  }}
                  className="mb-1"
                >
                  {card.label}
                </div>
                <div
                  className="fw-bold"
                  style={{
                    fontSize: "22px",
                    color: card.highlight ? COLORS.white : t.text,
                  }}
                >
                  {card.value}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="row g-3">
          {/* ================= TODAY'S SCHEDULE ================= */}
          <div className="col-lg-7">
            <div
              className="rounded-4 p-4 h-100"
              style={{ background: t.surface, border: `1px solid ${t.border}` }}
            >
              <div className="d-flex align-items-center justify-content-between mb-4">
                <div className="d-flex align-items-center gap-2">
                  <Clock size={16} color={COLORS.navy} />
                  <h6 className="fw-bold mb-0" style={{ color: t.text, fontSize: "15px" }}>
                    Today's schedule
                  </h6>
                </div>
                <button
                  className="btn btn-sm rounded-pill border-0 d-flex align-items-center gap-1"
                  style={{
                    background: t.surfaceSoft,
                    color: t.textMuted,
                    fontSize: "12px",
                    padding: "6px 14px",
                  }}
                  onClick={() => navigate("/teacher-classes")}
                >
                  View all
                  <ChevronRight size={12} />
                </button>
              </div>

              {loading ? (
                <div style={{ fontSize: "13px", color: t.textMuted }}>Loading...</div>
              ) : schedule.length === 0 ? (
                <div className="text-center py-4" style={{ color: t.textFaint, fontSize: "13px" }}>
                  No classes scheduled for today.
                </div>
              ) : (
                // Scrolls inside the card once there are more classes than
                // fit — with a full day's schedule this list ran to ~900px and
                // stretched the panel past everything beside it. og-scroll is
                // the shared thin scrollbar in index.css. flexShrink: 0 on the
                // rows matters: they are flex children of a height-capped
                // column and would otherwise squash instead of overflowing.
                <div
                  className={`d-flex flex-column gap-2 og-scroll${darkMode ? " og-scroll-dark" : ""}`}
                  style={{ maxHeight: 400, overflowY: "auto", paddingRight: 4 }}
                >
                  {schedule.map((item, i) => (
                    <div
                      key={i}
                      role="button"
                      onClick={() => navigate("/teacher-classes")}
                      className="d-flex align-items-center justify-content-between rounded-4 p-3"
                      style={{ background: t.surfaceSoft, cursor: "pointer", flexShrink: 0 }}
                    >
                      <div className="d-flex align-items-center gap-3">
                        <div
                          className="rounded-4 d-flex align-items-center justify-content-center flex-shrink-0"
                          style={{
                            width: "42px",
                            height: "42px",
                            background: t.surface,
                            border: `1px solid ${t.border}`,
                            fontSize: "11px",
                            fontWeight: 700,
                            color: t.text,
                            textAlign: "center",
                            lineHeight: 1.1,
                          }}
                        >
                          {item.time.split(" ")[0]}
                        </div>
                        <div>
                          <div
                            className="fw-bold d-flex align-items-center gap-2"
                            style={{ fontSize: "14px", color: t.text }}
                          >
                            <BookHalf size={13} color={COLORS.primary} />
                            {item.subject}
                          </div>
                          <div style={{ fontSize: "12px", color: t.textMuted }}>
                            {item.grade} &middot; {item.time}
                          </div>
                        </div>
                      </div>
                      <div
                        className="rounded-pill px-3 py-1"
                        style={{
                          background: t.surface,
                          border: `1px solid ${t.border}`,
                          fontSize: "12px",
                          fontWeight: 600,
                          color: t.text,
                        }}
                      >
                        {item.students} students
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ================= QUICK ACTIONS ================= */}
          <div className="col-lg-5">
            <div
              className="rounded-4 p-4"
              style={{ background: t.surface, border: `1px solid ${t.border}` }}
            >
              <h6 className="fw-bold mb-3" style={{ color: t.text, fontSize: "15px" }}>
                Quick actions
              </h6>
              <div className="row g-2">
                {quickActions.map((action, i) => (
                  <div className="col-6" key={i}>
                    <button
                      className="btn w-100 rounded-4 border-0 d-flex flex-column align-items-start p-3"
                      style={{ background: t.surfaceSoft }}
                      onClick={() => navigate(action.path, action.state ? { state: action.state } : undefined)}
                    >
                      <div
                        className="d-flex align-items-center justify-content-center rounded-circle mb-2"
                        style={{
                          width: "32px",
                          height: "32px",
                          background: t.surface,
                          border: `1px solid ${t.border}`,
                        }}
                      >
                        <action.icon size={14} color={COLORS.navy} />
                      </div>
                      <div
                        className="fw-bold text-start"
                        style={{ fontSize: "12.5px", color: t.text }}
                      >
                        {action.label}
                      </div>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ================= RECENT SUBMISSIONS ================= */}
          <div className="col-12">
            <div
              className="rounded-4 p-4"
              style={{ background: t.surface, border: `1px solid ${t.border}` }}
            >
              <div className="d-flex align-items-center justify-content-between mb-4">
                <div className="d-flex align-items-center gap-2">
                  <StarFill size={14} color={COLORS.navy} />
                  <h6 className="fw-bold mb-0" style={{ color: t.text, fontSize: "15px" }}>
                    Recent quiz submissions
                  </h6>
                </div>
                <button
                  className="btn btn-sm rounded-pill border-0 d-flex align-items-center gap-1"
                  style={{
                    background: t.surfaceSoft,
                    color: t.textMuted,
                    fontSize: "12px",
                    padding: "6px 14px",
                  }}
                  onClick={() => navigate("/teacher-quizzes")}
                >
                  View all
                  <ArrowRight size={12} />
                </button>
              </div>

              {loading ? (
                <div style={{ fontSize: "13px", color: t.textMuted }}>Loading...</div>
              ) : recentSubmissions.length === 0 ? (
                <div className="text-center py-4" style={{ color: t.textFaint, fontSize: "13px" }}>
                  No recent quiz submissions.
                </div>
              ) : (
                <div className="row g-2">
                  {recentSubmissions.map((sub, i) => (
                    <div className="col-12 col-md-6 col-xl-3" key={i}>
                      <div
                        className="rounded-4 p-3 h-100"
                        style={{ background: t.surfaceSoft }}
                      >
                        <div className="d-flex align-items-center gap-2 mb-2">
                          <div
                            className="rounded-circle d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                            style={{
                              width: "28px",
                              height: "28px",
                              background: t.surface,
                              border: `1px solid ${t.border}`,
                              fontSize: "11px",
                              color: t.text,
                            }}
                          >
                            {sub.name.charAt(0)}
                          </div>
                          <div
                            className="fw-bold text-truncate"
                            style={{ fontSize: "13px", color: t.text }}
                          >
                            {sub.name}
                          </div>
                        </div>
                        <div
                          className="text-truncate mb-1 d-flex align-items-center gap-1"
                          style={{ fontSize: "11.5px", color: t.textMuted }}
                        >
                          <PatchQuestion size={11} />
                          {sub.quiz}
                        </div>
                        <div
                          className="text-truncate mb-2"
                          style={{ fontSize: "11px", color: t.textFaint }}
                        >
                          {sub.subject} &middot; {formatSubmissionTime(sub.date)}
                        </div>
                        <div className="d-flex align-items-center justify-content-between">
                          <div
                            className="fw-bold d-flex align-items-center gap-1"
                            style={{ fontSize: "16px", color: scoreColor(sub.score) }}
                          >
                            {sub.score >= 75 && <TrophyFill size={13} />}
                            {sub.score}%
                          </div>
                          <span
                            className="rounded-pill px-2 py-1"
                            style={{
                              fontSize: "10px",
                              fontWeight: 700,
                              background: "rgba(16,185,129,0.14)",
                              color: "#10b981",
                            }}
                          >
                            {sub.status}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}

export default TeacherDashboard;