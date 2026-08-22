import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

import {
  PlayCircleFill,
  CameraVideoFill,
  PatchQuestionFill,
  MortarboardFill,
  FileEarmarkPdfFill,
  Calendar3,
  LockFill,
} from "react-bootstrap-icons";

import StudentSidebar from "../components/StudentSlidebar";
import StudentTopBar from "../components/StudentTopBar";
import QuizInstructionsModal from "./QuizInstructions";
import QuizStartModal from "./QuizStart";
import API from "../services/api";
import { getPaymentStatusBadge, formatStatusDate } from "../utils/paymentStatus";

// ---- Brand tokens (Guru Online Institute) ----
const BRAND = {
  primary: "#FF9204",
  primaryDark: "#E67E00",
  primarySoft: "rgba(255, 146, 4, 0.1)",
  navy: "#001845",
  navySoft: "rgba(0, 24, 69, 0.05)",
  bg: "#F8FAFC",
  white: "#FFFFFF",
  success: "#10b981",
  danger: "#ef4444",
  amber: "#f59e0b",
};

// Per-course action gating — the payment system is per class/course, not
// per student, so each card enables/disables its own Recording/Join/Quiz
// buttons based on that course's own status (paymentAccessService.js).
const STATUS_COPY = {
  "Pending Verification": { message: "Waiting for payment approval.", action: null },
  Expired: { message: "Payment expired.", action: "Renew Payment" },
  Rejected: { message: "Payment rejected.", action: "Upload Payment" },
};

// left accent color per course status
const accentFor = (status) => {
  if (status === "Active") return `linear-gradient(180deg, ${BRAND.primary}, #ffb64d)`;
  if (status === "Expired" || status === "Rejected") return "linear-gradient(180deg, #ef4444, #f87171)";
  return "linear-gradient(180deg, #f59e0b, #fbbf24)"; // Pending Verification
};

function initialsOf(name = "") {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();
}

const CSS = `
  .mc-card { transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease; }
  .mc-card:hover { transform: translateY(-4px); box-shadow: 0 18px 40px rgba(0,24,69,.12); }
  .mc-btn { transition: transform .15s ease, filter .15s ease, box-shadow .15s ease; }
  .mc-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.03); }
  .mc-btn:disabled { cursor: not-allowed; }
`;

function MyCourses() {
  const [formData, setFormData] = useState({
    fullName: "",
    profileImage: "",
  });

  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quizData, setQuizData] = useState(null);
  const [quizStep, setQuizStep] = useState(null); // "instructions" | "start" | null

  // The student's real scheduled sessions — the same source the Timetable
  // page reads. "Join Online Class" resolves the live session for a course
  // from this, so there is one online-class system, not two.
  const [timetable, setTimetable] = useState([]);
  const [joining, setJoining] = useState(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  useEffect(() => {
    loadCourses();
    loadProfile();
    loadTimetable();
  }, []);

  const loadTimetable = async () => {
    try {
      const email = localStorage.getItem("email");
      const res = await axios.get(`http://localhost:5000/api/my-timetable/${email}`);
      setTimetable(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.log(err);
      setTimetable([]);
    }
  };

  // Identical "live" test to MyTimetable.js: a session is joinable only
  // between its own start and end time, and never once cancelled.
  const isLiveNow = (item) => {
    if (item.sessionStatus === "Cancelled") return false;
    const now = new Date();
    const start = new Date(`${item.date} ${item.startTime}`);
    const end = new Date(`${item.date} ${item.endTime}`);
    return now >= start && now <= end;
  };

  // Joins through the SAME endpoint the Timetable uses, so attendance is
  // recorded identically and the Meet URL comes from the real Calendar
  // event rather than any second, duplicate online-class flow.
  const handleJoinOnlineClass = async (course) => {
    const live = timetable.find(
      (item) => String(item.courseId) === String(course.courseId || course._id) && isLiveNow(item)
    );

    if (!live) {
      alert("No class available");
      return;
    }

    setJoining(course.courseId || course._id);
    try {
      // Shared API instance so the JWT rides along: joining is now gated on
      // an active payment for THIS course, identified from the token.
      const res = await API.post(`/sessions/${live.sessionId}/join`, {
        studentId: localStorage.getItem("userId"),
      });

      if (!res.data?.meetingLink) {
        alert("No class available");
        return;
      }
      window.open(res.data.meetingLink, "_blank");
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Unable to join the class right now.");
    } finally {
      setJoining(null);
    }
  };

  // Every course the student has ever paid for — Active, Expired, Pending
  // Verification and Rejected all included, each with its own real status
  // (GET /api/payment/course-status/:studentId, paymentAccessService.js).
  const loadCourses = async () => {
    try {
      setLoading(true);
      const userId = localStorage.getItem("userId");

      const response = await API.get(`/payment/course-status/${userId}`, {
        skipPaymentRedirect: true,
      });

      setCourses(response.data?.data || []);
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };

  const loadProfile = async () => {
    try {
      const email = localStorage.getItem("email");
      const res = await API.get(`/auth/profile/${email}`);
      setFormData(res.data.data);
    } catch (error) {
      console.log(error);
    }
  };

  const handleQuiz = async (course) => {
    if (!course.enrollmentId) {
      alert("No quiz available yet");
      return;
    }
    try {
      const email = localStorage.getItem("email");
      const res = await axios.get(
        `http://localhost:5000/api/quizzes/student/${course.enrollmentId}/${email}`
      );

      if (!res.data) {
        alert("No quiz available yet");
        return;
      }

      setQuizData(res.data);
      setQuizStep("instructions");
    } catch (err) {
      console.log(err);
      alert("No quiz available yet");
    }
  };

  // theme helpers
  const surface = darkMode ? "rgba(255,255,255,0.04)" : BRAND.white;
  const cardBorder = darkMode ? "rgba(255,255,255,0.08)" : "rgba(0,24,69,0.08)";
  const textMain = darkMode ? BRAND.white : BRAND.navy;
  const textMuted = darkMode ? "#a0aec0" : "#718096";
  const softLine = darkMode ? "rgba(255,255,255,0.08)" : "rgba(0,24,69,0.08)";
  const ghostBorder = darkMode ? "rgba(255,255,255,0.15)" : "rgba(0,24,69,0.14)";

  const btnBase = {
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8,
    borderRadius: 12, padding: "11px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer",
  };
  const ghostBtn = { ...btnBase, background: darkMode ? "rgba(255,255,255,0.03)" : "#fff", color: textMain, border: `1px solid ${ghostBorder}` };
  const primaryBtn = { ...btnBase, background: `linear-gradient(135deg, ${BRAND.primary}, ${BRAND.primaryDark})`, color: "#fff", border: "none", boxShadow: "0 8px 18px rgba(255,146,4,0.28)" };
  const greenBtn = { ...btnBase, background: "rgba(16,185,129,0.1)", color: BRAND.success, border: `1px solid rgba(16,185,129,0.4)` };

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden", background: BRAND.bg }}>
      <style>{CSS}</style>
      {/* Sidebar */}
      <StudentSidebar />

      {/* Main Content */}
      <div
        className="flex-grow-1"
        style={{
          background: darkMode
            ? "linear-gradient(145deg, #00081a 0%, #050d22 100%)"
            : "linear-gradient(145deg, #F4F6FB 0%, #eef2f7 100%)",
          minHeight: "100vh",
          overflowY: "auto",
          height: "100vh",
        }}
      >
        {/* TOP BAR */}
        <div className="px-5">
          <StudentTopBar
            darkMode={darkMode}
            student={formData}
            title="My Courses"
            subtitle={`${courses.length} enrolled course${courses.length !== 1 ? "s" : ""}`}
          />
        </div>

        {/* CONTENT */}
        <div className="px-5 py-4">
          {loading ? (
            <div className="row g-4">
              {[1, 2].map((i) => (
                <div className="col-lg-6" key={i}>
                  <div className="rounded-4" style={{ height: 230, background: surface, border: `1px solid ${cardBorder}` }} />
                </div>
              ))}
            </div>
          ) : courses.length === 0 ? (
            <div className="text-center rounded-4 py-5" style={{ background: surface, border: `1px solid ${cardBorder}` }}>
              <MortarboardFill size={40} color={BRAND.primary} />
              <h4 className="mt-3 fw-bold" style={{ color: textMain }}>No courses yet</h4>
              <p style={{ color: textMuted, fontSize: 14 }}>Once you enroll in a course, it'll show up here.</p>
            </div>
          ) : (
            <div className="row g-4">
              {courses.map((course, index) => {
                const isActive = course.status === "Active";
                const badge = getPaymentStatusBadge(course.status);
                const copy = STATUS_COPY[course.status];

                return (
                  <div className="col-lg-6" key={course.courseId || index}>
                    <div
                      className="mc-card rounded-4 h-100 position-relative"
                      style={{ background: surface, border: `1px solid ${cardBorder}`, overflow: "hidden", boxShadow: "0 6px 20px rgba(0,24,69,.05)" }}
                    >
                      {/* status accent edge */}
                      <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: accentFor(course.status) }} />

                      {/* HEADER */}
                      <div
                        className="p-3 px-4 d-flex justify-content-between align-items-start flex-wrap gap-2"
                        style={{ background: darkMode ? "rgba(255,255,255,0.02)" : "linear-gradient(180deg,#F8FAFC,transparent)", borderBottom: `1px solid ${softLine}` }}
                      >
                        <div>
                          <h5 className="mb-1 fw-bold" style={{ color: textMain, fontSize: 18, letterSpacing: "-.01em" }}>{course.subject}</h5>
                          <small style={{ color: textMuted, fontWeight: 600 }}>{course.grade}</small>
                        </div>

                        <div className="d-flex align-items-center gap-2 flex-wrap">
                          {course.classType && (
                            <span style={{ background: BRAND.primarySoft, color: BRAND.primaryDark, fontSize: 11, fontWeight: 800, padding: "5px 13px", borderRadius: 999 }}>
                              {course.classType}
                            </span>
                          )}
                          <span className={badge.badgeClass} style={{ fontSize: 11 }}>{badge.label}</span>
                        </div>
                      </div>

                      {/* BODY */}
                      <div className="p-4">
                        <div className="d-flex align-items-center justify-content-between flex-wrap gap-3 mb-3">
                          {/* Teacher */}
                          <div className="d-flex align-items-center">
                            <div
                              className="d-flex justify-content-center align-items-center fw-bold me-3"
                              style={{ width: 48, height: 48, borderRadius: 14, background: BRAND.primarySoft, color: BRAND.primaryDark, fontSize: 15 }}
                            >
                              {initialsOf(course.teacherName)}
                            </div>
                            <div>
                              <p className="mb-0" style={{ fontSize: 10.5, color: textMuted, textTransform: "uppercase", letterSpacing: "0.5px", fontWeight: 700 }}>Teacher</p>
                              <h6 className="fw-bold mb-0" style={{ color: textMain }}>{course.teacherName}</h6>
                            </div>
                          </div>

                          {/* Valid until / Expired on */}
                          {course.expiryDate && (course.status === "Active" || course.status === "Expired") && (
                            <div className="text-end">
                              <p className="mb-0" style={{ fontSize: 10.5, color: textMuted, textTransform: "uppercase", letterSpacing: "0.5px", fontWeight: 700 }}>
                                {course.status === "Active" ? "Valid until" : "Expired on"}
                              </p>
                              <h6 className="mb-0 d-flex align-items-center gap-1 justify-content-end" style={{ fontSize: 13, fontWeight: 800, color: course.status === "Active" ? BRAND.success : BRAND.danger }}>
                                <Calendar3 size={12} />
                                {formatStatusDate(course.expiryDate)}
                              </h6>
                            </div>
                          )}
                        </div>

                        <hr style={{ borderColor: softLine }} />

                        {/* ACTIONS (2x2 grid) */}
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, ...(!isActive ? { opacity: 0.45, pointerEvents: "none", filter: "grayscale(0.2)" } : {}) }}>
                          <button
                            className="mc-btn"
                            disabled={!isActive}
                            onClick={() =>
                              navigate("/course-recordings", {
                                state: { subject: course.subject, grade: course.grade, classType: course.classType || null, teacherName: course.teacherName },
                              })
                            }
                            style={ghostBtn}
                          >
                            <PlayCircleFill size={15} /> Recording
                          </button>

                          <button
                            className="mc-btn"
                            disabled={!isActive || joining === (course.courseId || course._id)}
                            onClick={() => handleJoinOnlineClass(course)}
                            style={primaryBtn}
                          >
                            <CameraVideoFill size={15} />
                            {joining === (course.courseId || course._id) ? "Joining…" : "Join Online Class"}
                          </button>

                          <button className="mc-btn" disabled={!isActive} onClick={() => handleQuiz(course)} style={greenBtn}>
                            <PatchQuestionFill size={15} /> Quiz
                          </button>

                          {/* Goes to Order Tutes (/order-material), the same
                              page the student sidebar links to. The navigation
                              state that used to be passed here was read by
                              neither page, so it is not carried over. */}
                          <button
                            className="mc-btn"
                            disabled={!isActive}
                            onClick={() => navigate("/order-material")}
                            style={ghostBtn}
                          >
                            <FileEarmarkPdfFill size={15} /> Materials
                          </button>
                        </div>

                        {/* Non-active status message + action */}
                        {copy && (
                          <div
                            className="d-flex align-items-center justify-content-between flex-wrap gap-2 mt-3 rounded-3"
                            style={{
                              padding: "11px 14px",
                              background: course.status === "Pending Verification" ? "rgba(245,158,11,0.08)" : "rgba(239,68,68,0.08)",
                              border: `1px solid ${course.status === "Pending Verification" ? "rgba(245,158,11,0.2)" : "rgba(239,68,68,0.2)"}`,
                            }}
                          >
                            <small className="d-flex align-items-center gap-2" style={{ color: course.status === "Pending Verification" ? BRAND.amber : BRAND.danger, fontWeight: 700 }}>
                              <LockFill size={13} />
                              {copy.message}
                            </small>
                            {copy.action && (
                              <button
                                className="mc-btn border-0"
                                style={{ ...primaryBtn, borderRadius: 999, padding: "8px 18px", fontSize: 12.5 }}
                                onClick={() => navigate("/payment")}
                              >
                                {copy.action}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <QuizInstructionsModal
        show={quizStep === "instructions"}
        quizData={quizData}
        onClose={() => setQuizStep(null)}
        onContinue={() => setQuizStep("start")}
      />

      <QuizStartModal
        show={quizStep === "start"}
        quizData={quizData}
        onClose={() => setQuizStep(null)}
        onBack={() => setQuizStep("instructions")}
      />
    </div>
  );
}

export default MyCourses;