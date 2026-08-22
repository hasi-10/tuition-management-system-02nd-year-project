import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";

import {
  Calendar3,
  People,
  PatchQuestion,
  Clock,
  Link45deg,
  PlayCircle,
  Plus,
  XLg,
  GraphUp,
  CloudUpload,
  FileEarmarkPdfFill,
  BarChartLine,
  StopCircle,
  CheckCircle,
  MortarboardFill,
  Trash,
  PersonCheckFill,
} from "react-bootstrap-icons";

import axios from "axios";
import { isSessionLive } from "../../utils/sessionStatus";
import { formatGradeLabel, formatClassLabel } from "../../utils/classLevels";

/*
  Brand palette — navy / orange / white / light-bg, plus three status
  accents used ONLY for the session groups:
    red = live now, amber = upcoming, green = completed.
*/
const COLORS = {
  primary: "#FF9204",
  primaryDark: "#e07f00",
  navy: "#001845",
  bg: "#F4F6FB",
  white: "#FFFFFF",
};
const RED = "#e5262f";   // live now
const AMBER = "#f59e0b"; // upcoming
const GREEN = "#16a34a"; // completed

// Small style block for hover / focus / keyframes that inline styles can't do.
const CSS = `
  @keyframes tcFade { from { opacity: 0 } to { opacity: 1 } }
  @keyframes tcPop  { from { opacity: 0; transform: translateY(12px) scale(.98) } to { opacity: 1; transform: none } }
  .tc-lift { transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease; }
  .tc-lift:hover { transform: translateY(-2px); }
  .tc-primary { transition: transform .16s ease, box-shadow .16s ease, filter .16s ease; }
  .tc-primary:hover { transform: translateY(-1px); filter: brightness(1.03); }
  .tc-icon { transition: transform .15s ease, border-color .15s ease, color .15s ease; }
  .tc-icon:hover { transform: translateY(-1px); }
  .tc-input:focus { border-color: ${COLORS.primary} !important; box-shadow: 0 0 0 3px rgba(255,146,4,.15) !important; }
  .tc-session { transition: border-color .15s ease, background .15s ease, box-shadow .15s ease; }
  .tc-session:hover { border-color: rgba(0,24,69,.16); }

  /* Live "class happening now" indicator */
  .tc-livedot { width: 9px; height: 9px; border-radius: 50%; background: #fff; position: relative; display: inline-block; flex-shrink: 0; }
  .tc-livedot::after { content: ""; position: absolute; inset: -4px; border-radius: 50%; border: 2px solid rgba(255,255,255,.9); animation: tcPing 1.4s cubic-bezier(0,0,.2,1) infinite; }
  @keyframes tcPing { 0% { transform: scale(.6); opacity: .9 } 80%, 100% { transform: scale(1.9); opacity: 0 } }
  .tc-liveglow { animation: tcGlow 2s ease-in-out infinite; }
  @keyframes tcGlow {
    0%, 100% { box-shadow: 0 0 0 4px rgba(229,38,47,.10), 0 10px 26px rgba(229,38,47,.12) }
    50%      { box-shadow: 0 0 0 6px rgba(229,38,47,.16), 0 12px 30px rgba(229,38,47,.22) }
  }
`;

function TeacherClasses() {
  const navigate = useNavigate();

  const userId = localStorage.getItem("userId");

  const [darkMode, setDarkMode] = useState(
    localStorage.getItem("theme") === "dark"
  );

  useEffect(() => {
    setDarkMode(localStorage.getItem("theme") === "dark");
  }, []);

  const [showForm, setShowForm] = useState(false);

  // Re-render every 30s so clock-based "live now" detection updates itself.
  const [, setNowTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setNowTick((n) => n + 1), 30000);
    return () => clearInterval(id);
  }, []);

  const [teacherMongoId, setTeacherMongoId] = useState(null);
  const [teacherSubject, setTeacherSubject] = useState("");
  const [courseSessions, setCourseSessions] = useState([]);
  const [loadingCourseSessions, setLoadingCourseSessions] = useState(true);
  const [showAttendanceModal, setShowAttendanceModal] = useState(false);
  const [attendanceReport, setAttendanceReport] = useState([]);
  const [attendanceCourseLabel, setAttendanceCourseLabel] = useState("");

  const [formData, setFormData] = useState({
    grade: "",
    classType: "",
    date: "",
    startTime: "",
    endTime: "",
  });

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const loadTeacherProfile = async () => {
    try {
      const teacherRes = await axios.get(
        `http://localhost:5000/api/teachers/user/${userId}`
      );
      setTeacherMongoId(teacherRes.data._id);
      setTeacherSubject(teacherRes.data.subject || "");
    } catch (err) {
      console.error("Error loading teacher profile:", err);
    }
  };

  useEffect(() => {
    loadTeacherProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadCourseSessions = async () => {
    setLoadingCourseSessions(true);
    try {
      const res = await axios.get(
        `http://localhost:5000/api/courses/teacher/${teacherMongoId}`
      );

      const withSessions = await Promise.all(
        res.data.map(async (course) => {
          try {
            const sRes = await axios.get(
              `http://localhost:5000/api/sessions/course/${course._id}`
            );
            return { ...course, sessions: sRes.data.data || [] };
          } catch (err) {
            return { ...course, sessions: [] };
          }
        })
      );

      setCourseSessions(withSessions);
    } catch (err) {
      console.error("Error loading course sessions:", err);
    } finally {
      setLoadingCourseSessions(false);
    }
  };

  useEffect(() => {
    if (teacherMongoId) loadCourseSessions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teacherMongoId]);

  const handleToggleMeeting = async (course) => {
    try {
      await axios.put(
        `http://localhost:5000/api/courses/${course._id}/meeting-access`,
        { open: !course.meetingOpen }
      );
      loadCourseSessions();
    } catch (err) {
      console.log(err);
      alert("Failed to update meeting access.");
    }
  };

  const handleCancelSession = async (session) => {
    const reason = window.prompt("Reason for cancelling this class (optional):", "");
    if (reason === null) return;

    try {
      await axios.put(`http://localhost:5000/api/sessions/${session._id}/cancel`, {
        reason,
      });
      alert("Session cancelled and students notified.");
      loadCourseSessions();
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to cancel session.");
    }
  };

  const handleDeleteSession = async (session) => {
    if (!window.confirm("Delete this class permanently? This cannot be undone.")) return;
    try {
      await axios.delete(`http://localhost:5000/api/sessions/${session._id}`);
      loadCourseSessions();
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to delete session.");
    }
  };

  // The recording-upload navigation was removed: uploading a class recording
  // is an admin action now, so this page no longer offers it.

  const handleStartSession = (session) => {
    if (!session.meetingLink) {
      alert("No meeting link found for this session.");
      return;
    }
    window.open(session.meetingLink, "_blank");
  };

  const handleEndSession = async (session) => {
    if (!window.confirm("End this class now?")) return;
    try {
      await axios.put(`http://localhost:5000/api/sessions/${session._id}/end`);
      loadCourseSessions();
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to end session.");
    }
  };

  const handleViewAttendance = async (course) => {
    try {
      const res = await axios.get(
        `http://localhost:5000/api/attendance-reports/course/${course._id}`
      );
      setAttendanceReport(res.data.data || []);
      // formatClassLabel normalises the grade, so this label (which also ends
      // up in the attendance PDF) never reads "Grade Grade 10".
      setAttendanceCourseLabel(`${course.subject} – ${formatClassLabel(course.grade, course.classType)}`);
      setShowAttendanceModal(true);
    } catch (err) {
      console.log(err);
      alert("Failed to load attendance report.");
    }
  };

  const handleCancel = () => {
    setFormData({
      grade: "",
      classType: "",
      date: "",
      startTime: "",
      endTime: "",
    });
    setShowForm(false);
  };

  const handleScheduleClass = async () => {
    if (!formData.grade || !formData.date || !formData.startTime || !formData.endTime) {
      alert("Please fill in all fields");
      return;
    }

    try {
      await axios.post("http://localhost:5000/api/sessions/schedule", {
        teacherId: teacherMongoId,
        grade: formData.grade,
        classType: formData.classType || null,
        date: formData.date,
        startTime: formData.startTime,
        endTime: formData.endTime,
      });

      alert("Class scheduled successfully! Enrolled students have been notified.");

      loadCourseSessions();
      handleCancel();
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to schedule class.");
    }
  };

  // ---- theme tokens (navy / orange / white / bg only) ----
  const t = {
    page: darkMode ? "#050d22" : COLORS.bg,
    surface: darkMode ? "#0b1b3d" : COLORS.white,
    surfaceSoft: darkMode ? "#0f2249" : "#F8FAFC",
    border: darkMode ? "rgba(255,255,255,0.09)" : "rgba(0,24,69,0.09)",
    borderStrong: darkMode ? "rgba(255,255,255,0.16)" : "rgba(0,24,69,0.14)",
    text: darkMode ? "#eef3ff" : "#0b1f42",
    textMuted: darkMode ? "rgba(255,255,255,0.64)" : "rgba(11,31,66,0.62)",
    textFaint: darkMode ? "rgba(255,255,255,0.42)" : "rgba(11,31,66,0.40)",
    shadowSm: darkMode
      ? "0 1px 2px rgba(0,0,0,.4)"
      : "0 1px 2px rgba(0,24,69,.05), 0 1px 3px rgba(0,24,69,.06)",
    shadowMd: darkMode
      ? "0 12px 28px rgba(0,0,0,.4)"
      : "0 4px 12px rgba(0,24,69,.06), 0 12px 28px rgba(0,24,69,.06)",
  };

  const primaryBtn = {
    background: COLORS.primary,
    color: COLORS.white,
    border: "none",
    boxShadow: "0 8px 20px rgba(255,146,4,0.30)",
  };
  const navyBtn = {
    background: darkMode ? "rgba(255,255,255,0.12)" : COLORS.navy,
    color: COLORS.white,
    border: "none",
  };
  const ghostBtn = {
    background: t.surfaceSoft,
    color: t.text,
    border: `1px solid ${t.borderStrong}`,
  };
  const iconBtn = {
    width: "34px",
    height: "34px",
    borderRadius: "11px",
    background: t.surfaceSoft,
    border: `1px solid ${t.borderStrong}`,
    color: t.text,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  };
  const pill = {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    fontWeight: 700,
    borderRadius: "999px",
    fontFamily: "inherit",
    cursor: "pointer",
  };
  // orange outline pill used for the course-card upload button
  const uploadPill = {
    ...pill,
    fontSize: 11,
    padding: "6px 11px",
    background: "rgba(255,146,4,0.12)",
    color: COLORS.primary,
    border: "1px solid rgba(255,146,4,0.35)",
  };

  const inputStyle = {
    width: "100%",
    fontSize: "13.5px",
    color: t.text,
    background: t.surfaceSoft,
    border: `1px solid ${t.borderStrong}`,
    borderRadius: "12px",
    padding: "11px 14px",
    outline: "none",
  };

  const gradePill = {
    fontSize: "10.5px",
    fontWeight: 700,
    borderRadius: "999px",
    padding: "3px 9px",
    background: darkMode ? "rgba(255,255,255,0.08)" : "rgba(0,24,69,0.06)",
    color: darkMode ? "#cdd9f5" : COLORS.navy,
  };

  const FieldLabel = ({ children }) => (
    <label className="fw-bold mb-2 d-block" style={{ fontSize: "12.5px", color: t.text }}>
      {children}
    </label>
  );

  // ---- flatten sessions + bucket them into the three groups ----
  // Live detection (backend "Live"/"Ongoing" OR clock inside window) lives
  // in utils/sessionStatus.js now, shared with Admin Online Classes so the
  // two pages can never compute "live" differently from each other.
  const flat = courseSessions.flatMap((course) =>
    (course.sessions || []).map((session) => ({ session, course }))
  );

  const liveGroup = flat.filter((x) => isSessionLive(x.session));
  const upcomingGroup = flat
    .filter((x) => !isSessionLive(x.session) && x.session.status === "Scheduled")
    .sort((a, b) => new Date(a.session.date) - new Date(b.session.date));
  // A finished or cancelled class stays visible for exactly 2 days after
  // its own date, then drops off this list automatically. Nothing is
  // deleted — see the note in the backend cleanup — this is the display
  // window, recomputed on every render so it ages out on its own.
  const RETENTION_DAYS = 2;
  const withinRetention = (session) => {
    const sessionDate = new Date(session.date);
    if (Number.isNaN(sessionDate.getTime())) return true; // never hide a malformed record
    const ageMs = Date.now() - sessionDate.getTime();
    return ageMs <= RETENTION_DAYS * 24 * 60 * 60 * 1000;
  };

  const byNewestDate = (a, b) => new Date(b.session.date) - new Date(a.session.date);

  const endedGroup = flat
    .filter((x) => !isSessionLive(x.session) && x.session.status === "Completed" && withinRetention(x.session))
    .sort(byNewestDate);

  const cancelledGroup = flat
    .filter((x) => !isSessionLive(x.session) && x.session.status === "Cancelled" && withinRetention(x.session))
    .sort(byNewestDate);

  const openCount = courseSessions.filter((c) => c.meetingOpen).length;

  // ===================== presentational pieces =====================

  const StatCard = ({ icon, iconBg, iconColor, value, label }) => (
    <div className="col-6 col-md-3">
      <div
        className="tc-lift rounded-4 p-3 h-100"
        style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}
      >
        <div
          className="d-flex align-items-center justify-content-center rounded-3 mb-3"
          style={{ width: "40px", height: "40px", background: iconBg, color: iconColor }}
        >
          {icon}
        </div>
        <div style={{ fontSize: "24px", fontWeight: 800, letterSpacing: "-.03em", color: t.text, lineHeight: 1 }}>
          {value}
        </div>
        <div style={{ fontSize: "12.5px", fontWeight: 600, color: t.textMuted, marginTop: "5px" }}>
          {label}
        </div>
      </div>
    </div>
  );

  // compact course card — meeting toggle + UPLOAD RECORDING + attendance
  const CourseChip = ({ course }) => (
    <div className="col-12 col-md-6 col-xl-4">
      <div
        className="tc-lift rounded-4 p-3 h-100 d-flex align-items-center justify-content-between gap-2"
        style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}
      >
        <div className="d-flex align-items-center gap-3" style={{ minWidth: 0 }}>
          <div
            className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0"
            style={{ width: 40, height: 40, background: "rgba(255,146,4,0.14)", color: COLORS.primary }}
          >
            <MortarboardFill size={18} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="fw-bold text-truncate" style={{ fontSize: 14, color: t.text }}>
              {course.subject}
            </div>
            <span style={gradePill}>
              {formatClassLabel(course.grade, course.classType)}
            </span>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2 flex-shrink-0">
          {/* The "Recording" upload button was removed: recordings are
              published by the admin now, and a teacher only views the ones
              added for them (Class Recordings in the sidebar). */}
          <button
            title="Study materials"
            onClick={() => navigate("/teacher-study-materials", { state: { course } })}
            className="tc-primary"
            style={uploadPill}
          >
            <FileEarmarkPdfFill size={13} /> Materials
          </button>

          <button
            onClick={() => handleToggleMeeting(course)}
            className="tc-primary"
            title={course.meetingOpen ? "Meeting access is open" : "Meeting access is closed"}
            style={{
              ...pill,
              fontSize: 11,
              padding: "6px 10px",
              border: course.meetingOpen ? "none" : `1px solid ${t.borderStrong}`,
              background: course.meetingOpen ? "rgba(22,163,74,0.14)" : t.surfaceSoft,
              color: course.meetingOpen ? GREEN : t.textMuted,
            }}
          >
            <span
              style={{
                width: 28, height: 16, borderRadius: 999, position: "relative", flexShrink: 0,
                background: course.meetingOpen ? GREEN : t.textFaint, display: "inline-block",
              }}
            >
              <span
                style={{
                  position: "absolute", top: 2, left: course.meetingOpen ? 14 : 2,
                  width: 12, height: 12, borderRadius: "50%", background: "#fff", transition: "left .2s ease",
                }}
              />
            </span>
            {course.meetingOpen ? "Open" : "Closed"}
          </button>

          <button title="View attendance" style={iconBtn} className="tc-icon" onClick={() => handleViewAttendance(course)}>
            <BarChartLine size={15} />
          </button>
        </div>
      </div>
    </div>
  );

  // colored section header
  const GroupHeader = ({ color, soft, title, count }) => (
    <div className="d-flex align-items-center gap-2 mb-3">
      <span style={{ width: 11, height: 11, borderRadius: "50%", background: color, boxShadow: `0 0 0 4px ${soft}` }} />
      <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", color }}>
        {title}
      </span>
      <span style={{ fontSize: 11, fontWeight: 800, borderRadius: 999, padding: "2px 9px", background: soft, color }}>
        {count}
      </span>
      <span style={{ flex: 1, height: 1, background: t.border }} />
    </div>
  );

  // one session row — shared by all three groups
  const SessionRow = ({ session, course }) => {
    const live = isSessionLive(session);
    const cancelled = session.status === "Cancelled";

    return (
      <div
        className={`tc-session d-flex flex-wrap justify-content-between align-items-center gap-3 rounded-4 p-3 mb-2${live ? " tc-liveglow" : ""}`}
        style={{
          background: live
            ? `linear-gradient(0deg, rgba(229,38,47,0.08), rgba(229,38,47,0.08)), ${t.surface}`
            : t.surface,
          border: live ? `1.5px solid rgba(229,38,47,0.5)` : `1px solid ${t.border}`,
          boxShadow: live ? undefined : t.shadowSm,
        }}
      >
        <div className="d-flex align-items-center gap-3" style={{ minWidth: 0 }}>
          <div
            className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0"
            style={{ width: 42, height: 42, background: "rgba(255,146,4,0.14)", color: COLORS.primary }}
          >
            <MortarboardFill size={19} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="fw-bold d-flex align-items-center gap-2 flex-wrap" style={{ fontSize: 14.5, color: t.text }}>
              {course.subject}
              <span style={gradePill}>
                {formatClassLabel(course.grade, course.classType)}
              </span>
            </div>

            <div className="d-flex align-items-center gap-3 flex-wrap mt-1" style={{ fontSize: 12, color: t.textMuted, fontWeight: 500 }}>
              {live && (
                <span
                  className="rounded-pill px-2 py-1 d-inline-flex align-items-center gap-2"
                  style={{ background: RED, color: "#fff", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".03em" }}
                >
                  <span className="tc-livedot" /> Live now
                </span>
              )}
              {cancelled && (
                <span
                  className="rounded-pill px-2 py-1"
                  style={{ background: "rgba(229,38,47,0.12)", color: RED, fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".03em" }}
                >
                  Cancelled
                </span>
              )}
              {session.isAdHoc && (
                <span
                  className="rounded-pill px-2 py-1"
                  style={{ background: "rgba(99,102,241,0.14)", color: "#6366f1", fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".03em" }}
                >
                  Extra class
                </span>
              )}
              <span className="d-flex align-items-center gap-1">
                <Calendar3 size={13} />
                {new Date(session.date).toLocaleDateString()}
              </span>
              <span className="d-flex align-items-center gap-1">
                <Clock size={13} />
                {session.startTime} - {session.endTime}
              </span>
              {session.meetingLink && (
                <span className="d-flex align-items-center gap-1" style={{ wordBreak: "break-all" }}>
                  <Link45deg size={13} />
                  {session.meetingLink}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2 flex-wrap">
          {live && session.meetingLink && (
            <button
              className="tc-primary d-flex align-items-center gap-2"
              style={{ ...pill, background: RED, color: "#fff", fontSize: 12, padding: "7px 13px", boxShadow: "0 6px 16px rgba(229,38,47,0.32)" }}
              onClick={() => handleStartSession(session)}
            >
              <PlayCircle size={13} /> Join live
            </button>
          )}

          {!live && session.status === "Scheduled" && session.meetingLink && (
            <button
              className="tc-primary d-flex align-items-center gap-2"
              style={{ ...pill, ...primaryBtn, fontSize: 12, padding: "7px 13px" }}
              onClick={() => handleStartSession(session)}
            >
              <PlayCircle size={13} /> Start
            </button>
          )}

          {(live || session.status === "Scheduled") && (
            <button
              className="tc-primary d-flex align-items-center gap-2"
              style={{ ...pill, ...navyBtn, fontSize: 12, padding: "7px 13px" }}
              onClick={() => handleEndSession(session)}
            >
              <StopCircle size={13} /> End
            </button>
          )}

          <button
            title="Create quiz"
            style={iconBtn}
            className="tc-icon"
            onClick={() =>
              navigate("/teacher/create-quiz", {
                state: {
                  teacherId: course.teacherId,
                  teacherName: course.teacherName,
                  subject: course.subject,
                  grade: course.grade,
                  classType: course.classType || null,
                },
              })
            }
          >
            <PatchQuestion size={14} />
          </button>

          <button
            title="Attendance"
            style={iconBtn}
            className="tc-icon"
            onClick={() =>
              navigate(`/teacher/attendance/${session._id}`, {
                state: {
                  subject: course.subject,
                  grade: course.grade,
                  classType: course.classType || null,
                  teacherName: course.teacherName,
                  date: session.date,
                },
              })
            }
          >
            <PersonCheckFill size={14} />
          </button>

          {(live || session.status === "Scheduled") && (
            <button
              title="Cancel this class"
              style={{ ...iconBtn, color: "#ef4444", borderColor: "rgba(239,68,68,0.3)" }}
              className="tc-icon"
              onClick={() => handleCancelSession(session)}
            >
              <XLg size={13} />
            </button>
          )}

          {!live && (session.status === "Completed" || session.status === "Cancelled") && (
            <button
              title="Delete this class"
              style={{ ...iconBtn, color: "#ef4444", borderColor: "rgba(239,68,68,0.3)" }}
              className="tc-icon"
              onClick={() => handleDeleteSession(session)}
            >
              <Trash size={13} />
            </button>
          )}
        </div>
      </div>
    );
  };

  const QuickAction = ({ icon, iconBg, iconColor, title, subtitle, onClick }) => (
    <div className="col-6 col-md-3">
      <button
        className="tc-lift w-100 h-100 rounded-4 d-flex align-items-center gap-3 p-3 border-0"
        style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm, cursor: "pointer" }}
        onClick={onClick}
      >
        <div
          className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0"
          style={{ width: "44px", height: "44px", background: iconBg, color: iconColor }}
        >
          {icon}
        </div>
        <div className="text-start">
          <div className="fw-bold" style={{ fontSize: "13.5px", color: t.text }}>{title}</div>
          <div style={{ fontSize: "11.5px", color: t.textMuted }}>{subtitle}</div>
        </div>
      </button>
    </div>
  );

  const emptyBox = (msg) => (
    <div
      className="text-center rounded-4"
      style={{
        background: t.surfaceSoft,
        color: t.textFaint,
        fontSize: 13,
        padding: "36px 20px",
        border: `1px dashed ${t.borderStrong}`,
      }}
    >
      <MortarboardFill size={28} style={{ opacity: 0.7, marginBottom: 10 }} />
      <div>{msg}</div>
    </div>
  );

  return (
    <div className="container-fluid p-0" style={{ background: t.page, minHeight: "100vh" }}>
      <style>{CSS}</style>
      <div className="row g-0">
        {/* SIDEBAR */}
        <div className="col-auto">
          <TeacherSidebar />
        </div>

        {/* Main Content */}
        <div className="col">
          <TeacherTopNavbar title="My Classes" />

          <div className="container-fluid p-4" style={{ background: t.page, minHeight: "calc(100vh - 80px)" }}>
            {/* ---- Summary stats ---- */}
            <div className="row g-3 mb-4">
              <StatCard
                icon={<Calendar3 size={20} />}
                iconBg="rgba(255,146,4,0.14)"
                iconColor={COLORS.primary}
                value={courseSessions.length}
                label="Active courses"
              />
              <StatCard
                icon={<Clock size={20} />}
                iconBg={darkMode ? "rgba(255,255,255,0.10)" : "rgba(0,24,69,0.08)"}
                iconColor={darkMode ? "#fff" : COLORS.navy}
                value={upcomingGroup.length}
                label="Upcoming sessions"
              />
              {liveGroup.length > 0 ? (
                <StatCard
                  icon={<span className="tc-livedot" style={{ background: RED }} />}
                  iconBg="rgba(229,38,47,0.14)"
                  iconColor={RED}
                  value={liveGroup.length}
                  label="Live right now"
                />
              ) : (
                <StatCard
                  icon={<CheckCircle size={20} />}
                  iconBg="rgba(22,163,74,0.14)"
                  iconColor={GREEN}
                  value={openCount}
                  label="Meeting access open"
                />
              )}
              <StatCard
                icon={<People size={20} />}
                iconBg="rgba(99,102,241,0.14)"
                iconColor="#6366f1"
                value={flat.length}
                label="Total sessions"
              />
            </div>

            {/* ---- Your courses (meeting access + upload + attendance) ---- */}
            {courseSessions.length > 0 && (
              <div className="mb-4">
                <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
                  <div>
                    <h6 className="fw-bold mb-0" style={{ color: t.text }}>Your courses</h6>
                    <small style={{ color: t.textMuted }}>Toggle meeting access, upload a class recording, or open the attendance report</small>
                  </div>
                </div>
                <div className="row g-3">
                  {courseSessions.map((course) => (
                    <CourseChip key={course._id} course={course} />
                  ))}
                </div>
              </div>
            )}

            {/* ---- Sessions grouped by status ---- */}
            <div
              className="rounded-4 p-4 mb-4"
              style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}
            >
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                <div>
                  <h5 className="fw-bold mb-1" style={{ color: t.text }}>Class sessions</h5>
                  <small style={{ color: t.textMuted }}>
                    Live, upcoming and completed classes across all your courses
                  </small>
                </div>
                <button
                  className="tc-primary d-flex align-items-center gap-2"
                  style={{ ...pill, ...primaryBtn, fontSize: "13px", padding: "10px 20px" }}
                  onClick={() => setShowForm(true)}
                >
                  <Plus size={17} />
                  Schedule new class
                </button>
              </div>

              {loadingCourseSessions ? (
                <div className="text-center py-4 rounded-4" style={{ background: t.surfaceSoft, color: t.textFaint, fontSize: 13 }}>
                  Loading your classes...
                </div>
              ) : courseSessions.length === 0 ? (
                emptyBox("No active courses found. Ask an admin to assign you a grade first.")
              ) : flat.length === 0 ? (
                emptyBox("No sessions yet — schedule a class to get started.")
              ) : (
                <>
                  {liveGroup.length > 0 && (
                    <div className="mb-4">
                      <GroupHeader color={RED} soft="rgba(229,38,47,0.12)" title="Live now" count={liveGroup.length} />
                      {/* Each group scrolls independently, so one long list
                          never pushes the other groups off the page. */}
                      <div className="og-scroll" style={{ maxHeight: 340, overflowY: "auto", paddingRight: 4 }}>
                        {liveGroup.map(({ session, course }) => (
                          <SessionRow key={session._id} session={session} course={course} />
                        ))}
                      </div>
                    </div>
                  )}

                  {upcomingGroup.length > 0 && (
                    <div className="mb-4">
                      <GroupHeader color={AMBER} soft="rgba(245,158,11,0.14)" title="Upcoming" count={upcomingGroup.length} />
                      <div className="og-scroll" style={{ maxHeight: 340, overflowY: "auto", paddingRight: 4 }}>
                        {upcomingGroup.map(({ session, course }) => (
                          <SessionRow key={session._id} session={session} course={course} />
                        ))}
                      </div>
                    </div>
                  )}

                  {endedGroup.length > 0 && (
                    <div>
                      <GroupHeader color={GREEN} soft="rgba(22,163,74,0.14)" title="Ended" count={endedGroup.length} />
                      <div className="og-scroll" style={{ maxHeight: 340, overflowY: "auto", paddingRight: 4 }}>
                        {endedGroup.map(({ session, course }) => (
                          <SessionRow key={session._id} session={session} course={course} />
                        ))}
                      </div>
                    </div>
                  )}

                  {cancelledGroup.length > 0 && (
                    <div>
                      <GroupHeader color={RED} soft="rgba(229,38,47,0.12)" title="Cancelled" count={cancelledGroup.length} />
                      <div className="og-scroll" style={{ maxHeight: 340, overflowY: "auto", paddingRight: 4 }}>
                        {cancelledGroup.map(({ session, course }) => (
                          <SessionRow key={session._id} session={session} course={course} />
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* ---- Quick actions ---- */}
            <div className="row g-3">
              <QuickAction
                icon={<Calendar3 size={20} />}
                iconBg="rgba(255,146,4,0.14)"
                iconColor={COLORS.primary}
                title="Schedule class"
                onClick={() => setShowForm(true)}
              />
              <QuickAction
                icon={<PatchQuestion size={20} />}
                iconBg={darkMode ? "rgba(255,255,255,0.10)" : "rgba(0,24,69,0.08)"}
                iconColor={darkMode ? "#fff" : COLORS.navy}
                title="Create quiz"
                onClick={() => navigate("/teacher-quizzes")}
              />
              <QuickAction
                icon={<People size={20} />}
                iconBg="rgba(99,102,241,0.14)"
                iconColor="#6366f1"
                title="View students"
                onClick={() => navigate("/teacher-students")}
              />
              <QuickAction
                icon={<GraphUp size={20} />}
                iconBg="rgba(22,163,74,0.14)"
                iconColor={GREEN}
                title="Quiz Results"
                onClick={() => navigate("/teacher-results")}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ================= SCHEDULE NEW CLASS MODAL ================= */}
      {showForm && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) handleCancel();
          }}
          style={{
            position: "fixed", inset: 0, zIndex: 1050,
            background: "rgba(3,10,28,0.5)", backdropFilter: "blur(4px)",
            display: "flex", alignItems: "center", justifyContent: "center",
            padding: "16px", animation: "tcFade .2s ease",
          }}
        >
          <div
            className="rounded-4"
            style={{
              background: t.surface, border: `1px solid ${t.border}`,
              width: "100%", maxWidth: "640px", maxHeight: "90vh", overflowY: "auto",
              boxShadow: "0 24px 60px rgba(0,24,69,0.28)",
              animation: "tcPop .22s cubic-bezier(.2,.8,.2,1)",
            }}
          >
            <div className="d-flex justify-content-between align-items-center px-4 py-3" style={{ borderBottom: `1px solid ${t.border}` }}>
              <div>
                <h5 className="fw-bold mb-1" style={{ color: t.text }}>Schedule new class</h5>
                <small style={{ color: t.textMuted }}>Enrolled students are notified automatically.</small>
              </div>
              <button onClick={handleCancel} style={iconBtn} className="tc-icon">
                <XLg size={14} />
              </button>
            </div>

            <div className="p-4">
              {courseSessions.length === 0 ? (
                <div className="text-center py-4 rounded-4" style={{ background: t.surfaceSoft, color: t.textFaint, fontSize: 13 }}>
                  You have no active courses yet — ask an admin to assign you a grade before scheduling a class.
                </div>
              ) : (
                <>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <FieldLabel>Subject</FieldLabel>
                      <input
                        type="text"
                        className="tc-input"
                        value={teacherSubject}
                        disabled
                        style={{ ...inputStyle, opacity: 0.65, cursor: "not-allowed" }}
                      />
                    </div>

                    <div className="col-md-6">
                      <FieldLabel>Course</FieldLabel>
                      <select
                        className="tc-input"
                        value={formData.grade ? `${formData.grade}|${formData.classType || ""}` : ""}
                        onChange={(e) => {
                          const [grade, classType] = e.target.value.split("|");
                          setFormData({ ...formData, grade, classType: classType || "" });
                        }}
                        style={inputStyle}
                      >
                        <option value="">Select a course</option>
                        {courseSessions.map((c) => (
                          <option key={c._id} value={`${c.grade}|${c.classType || ""}`}>
                            {formatClassLabel(c.grade, c.classType)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-12">
                      <FieldLabel>Date</FieldLabel>
                      <input type="date" className="tc-input" name="date" value={formData.date} onChange={handleInputChange} style={inputStyle} />
                    </div>

                    <div className="col-md-6">
                      <FieldLabel>Start time</FieldLabel>
                      <input type="time" className="tc-input" name="startTime" value={formData.startTime} onChange={handleInputChange} style={inputStyle} />
                    </div>

                    <div className="col-md-6">
                      <FieldLabel>End time</FieldLabel>
                      <input type="time" className="tc-input" name="endTime" value={formData.endTime} onChange={handleInputChange} style={inputStyle} />
                    </div>
                  </div>

                  <div className="d-flex gap-2 mt-4">
                    <button
                      className="tc-primary d-flex align-items-center gap-2"
                      style={{ ...pill, ...primaryBtn, fontSize: "14px", padding: "11px 26px" }}
                      onClick={handleScheduleClass}
                    >
                      <Plus size={16} />
                      Save class
                    </button>
                    <button
                      className="tc-primary"
                      style={{ ...pill, ...ghostBtn, fontSize: "14px", padding: "11px 26px" }}
                      onClick={handleCancel}
                    >
                      Cancel
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= ATTENDANCE REPORT MODAL ================= */}
      {showAttendanceModal && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowAttendanceModal(false);
          }}
          style={{
            position: "fixed", inset: 0, zIndex: 1050,
            background: "rgba(3,10,28,0.5)", backdropFilter: "blur(4px)",
            display: "flex", alignItems: "center", justifyContent: "center",
            padding: "16px", animation: "tcFade .2s ease",
          }}
        >
          <div
            className="rounded-4"
            style={{
              background: t.surface, border: `1px solid ${t.border}`,
              width: "100%", maxWidth: "640px", maxHeight: "80vh", overflowY: "auto",
              boxShadow: "0 24px 60px rgba(0,24,69,0.28)",
              animation: "tcPop .22s cubic-bezier(.2,.8,.2,1)",
            }}
          >
            <div className="d-flex justify-content-between align-items-center px-4 py-3" style={{ borderBottom: `1px solid ${t.border}` }}>
              <div>
                <h5 className="fw-bold mb-1" style={{ color: t.text }}>Attendance report</h5>
                <small style={{ color: t.textMuted }}>{attendanceCourseLabel}</small>
              </div>
              <button onClick={() => setShowAttendanceModal(false)} style={iconBtn} className="tc-icon">
                <XLg size={14} />
              </button>
            </div>

            <div className="p-4">
              {attendanceReport.length === 0 ? (
                <div className="text-center py-4" style={{ color: t.textFaint, fontSize: 13 }}>
                  No enrolled students yet.
                </div>
              ) : (
                attendanceReport.map((row) => {
                  const pct = Number(row.percentage) || 0;
                  const pctColor = pct >= 75 ? GREEN : pct >= 50 ? COLORS.primary : "#ef4444";
                  return (
                    <div
                      key={row.studentId}
                      className="d-flex justify-content-between align-items-center py-3"
                      style={{ borderBottom: `1px solid ${t.border}` }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div className="fw-bold" style={{ fontSize: "13.5px", color: t.text }}>{row.studentName}</div>
                        <small style={{ color: t.textMuted }}>{row.email}</small>
                        <div style={{ height: 6, width: 130, borderRadius: 999, background: t.surfaceSoft, overflow: "hidden", marginTop: 8 }}>
                          <div style={{ height: "100%", width: `${Math.min(pct, 100)}%`, borderRadius: 999, background: "linear-gradient(90deg,#FF9204,#ffb64d)" }} />
                        </div>
                      </div>
                      <div className="text-end">
                        <div className="fw-bold" style={{ fontSize: "15px", color: pctColor }}>{row.percentage}%</div>
                        <small style={{ color: t.textFaint }}>{row.attendedCount}/{row.totalSessions} classes</small>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TeacherClasses;