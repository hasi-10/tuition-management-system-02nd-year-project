import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  Calendar3,
  Clock,
  ExclamationTriangleFill,
  ClipboardCheck,
  MortarboardFill,
} from "react-bootstrap-icons";

import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";

// ================= BRAND TOKENS =================
const BRAND = {
  navy: "#001845",
  navyDeep: "#000d29",
  orange: "#FF9204",
  orangeDeep: "#d97600",
  bg: "#F8FAFC",
  white: "#ffffff",
  ink: "#141a2b",
  slate: "#5b6478",
  slateLight: "#8b94a8",
  line: "#e5e9f0",
  success: "#16a34a",
  danger: "#dc3545",
};

// Same status -> badge mapping used on the per-session Attendance page, so
// the two screens read consistently.
const SESSION_STATUS_META = {
  Scheduled: { color: BRAND.navy, bg: "rgba(0,24,69,0.08)" },
  Completed: { color: BRAND.success, bg: "rgba(22,163,74,0.12)" },
  Cancelled: { color: BRAND.slate, bg: "rgba(91,100,120,0.12)" },
};

function StatusBadge({ status }) {
  const cfg = SESSION_STATUS_META[status] || { color: BRAND.slate, bg: "rgba(91,100,120,0.12)" };
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "5px 12px",
        borderRadius: 999,
        background: cfg.bg,
        color: cfg.color,
        fontSize: 12.5,
        fontWeight: 700,
        fontFamily: "'Inter', sans-serif",
      }}
    >
      {status}
    </span>
  );
}

function TeacherAttendanceList() {
  const navigate = useNavigate();
  const userId = localStorage.getItem("userId");

  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadScheduledClasses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadScheduledClasses = async () => {
    setLoading(true);
    setError("");
    try {
      const teacherRes = await axios.get(`http://localhost:5000/api/teachers/user/${userId}`);
      const teacherId = teacherRes.data._id;

      const coursesRes = await axios.get(`http://localhost:5000/api/courses/teacher/${teacherId}`);

      const withSessions = await Promise.all(
        coursesRes.data.map(async (course) => {
          try {
            const sRes = await axios.get(`http://localhost:5000/api/sessions/course/${course._id}`);
            return (sRes.data.data || []).map((session) => ({
              ...session,
              subject: course.subject,
              grade: course.grade,
              classType: course.classType || null,
              teacherName: course.teacherName,
            }));
          } catch (err) {
            return [];
          }
        })
      );

      const flat = withSessions.flat().sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setSessions(flat);
    } catch (err) {
      console.log(err);
      setError("Unable to load your scheduled classes right now. Please try again.");
      setSessions([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="d-flex" style={{ minHeight: "100vh" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@600&display=swap');
        .og-tal-row:hover { background: #FBFCFE; }
        .og-tal-view { transition: transform 0.18s ease, box-shadow 0.18s ease; }
        .og-tal-view:hover { transform: translateY(-1px); box-shadow: 0 8px 18px rgba(255,146,4,0.35) !important; }
        @keyframes og-tal-spin { to { transform: rotate(360deg); } }
      `}</style>

      <TeacherSidebar />

      <div className="flex-grow-1" style={{ background: BRAND.bg, minHeight: "100vh" }}>
        <TeacherTopNavbar title="Attendance" subtitle="Select a class to view its attendance" />

        <div className="container-fluid p-4">
          {loading ? (
            <div className="text-center py-5">
              <div
                style={{
                  width: 36,
                  height: 36,
                  margin: "0 auto 16px",
                  borderRadius: "50%",
                  border: `3px solid ${BRAND.line}`,
                  borderTopColor: BRAND.orange,
                  animation: "og-tal-spin 0.8s linear infinite",
                }}
              />
              <p className="mb-0" style={{ color: BRAND.slate, fontFamily: "'Inter', sans-serif" }}>
                Loading your scheduled classes...
              </p>
            </div>
          ) : error ? (
            <div
              className="d-flex align-items-center gap-2"
              role="alert"
              style={{
                background: "rgba(220,53,69,0.08)",
                border: "1px solid rgba(220,53,69,0.25)",
                color: BRAND.danger,
                borderRadius: 14,
                padding: "14px 16px",
                fontFamily: "'Inter', sans-serif",
                fontSize: 14,
              }}
            >
              <ExclamationTriangleFill size={16} />
              <span>{error}</span>
            </div>
          ) : (
            <div
              style={{
                background: BRAND.white,
                border: `1px solid ${BRAND.line}`,
                borderRadius: 20,
                boxShadow: "0 2px 10px rgba(10,22,40,0.04)",
              }}
            >
              <div style={{ padding: "22px 24px" }}>
                <h5
                  className="mb-3"
                  style={{ fontFamily: "'Fraunces', serif", fontWeight: 600, fontSize: 19, color: BRAND.ink }}
                >
                  Your Classes
                </h5>

                {sessions.length === 0 ? (
                  <div className="text-center py-5">
                    <MortarboardFill size={34} className="mb-3" style={{ opacity: 0.35, color: BRAND.slate }} />
                    <p className="mb-0" style={{ color: BRAND.slate, fontFamily: "'Inter', sans-serif" }}>
                      No scheduled classes found yet.
                    </p>
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table align-middle mb-0">
                      <thead>
                        <tr>
                          {["Subject", "Grade / Class Type", "Date", "Time", "Status", ""].map((h) => (
                            <th
                              key={h}
                              style={{
                                fontFamily: "'IBM Plex Mono', monospace",
                                fontSize: 10.5,
                                letterSpacing: "0.08em",
                                textTransform: "uppercase",
                                color: BRAND.slateLight,
                                fontWeight: 600,
                                borderBottom: `1px solid ${BRAND.line}`,
                                paddingBottom: 12,
                              }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sessions.map((session) => (
                          <tr key={session._id} className="og-tal-row" style={{ borderBottom: `1px solid ${BRAND.line}` }}>
                            <td
                              style={{
                                fontWeight: 700,
                                color: BRAND.ink,
                                fontFamily: "'Inter', sans-serif",
                                padding: "14px 8px",
                              }}
                            >
                              {session.subject}
                            </td>
                            <td style={{ color: BRAND.slate, fontFamily: "'Inter', sans-serif", fontSize: 13.5 }}>
                              {session.classType ? `${session.grade} – ${session.classType}` : session.grade}
                            </td>
                            <td style={{ color: BRAND.slate, fontFamily: "'Inter', sans-serif", fontSize: 13.5 }}>
                              <span className="d-inline-flex align-items-center gap-1">
                                <Calendar3 size={13} color={BRAND.slateLight} />
                                {new Date(session.date).toLocaleDateString()}
                              </span>
                            </td>
                            <td style={{ color: BRAND.slate, fontFamily: "'Inter', sans-serif", fontSize: 13.5 }}>
                              <span className="d-inline-flex align-items-center gap-1">
                                <Clock size={13} color={BRAND.slateLight} />
                                {session.startTime} - {session.endTime}
                              </span>
                            </td>
                            <td>
                              <StatusBadge status={session.status} />
                            </td>
                            <td className="text-end">
                              <button
                                type="button"
                                className="og-tal-view d-inline-flex align-items-center gap-2"
                                onClick={() =>
                                  navigate(`/teacher/attendance/${session._id}`, {
                                    state: {
                                      subject: session.subject,
                                      grade: session.grade,
                                      classType: session.classType,
                                      teacherName: session.teacherName,
                                      date: session.date,
                                    },
                                  })
                                }
                                style={{
                                  background: `linear-gradient(135deg, ${BRAND.orange}, ${BRAND.orangeDeep})`,
                                  color: "#fff",
                                  border: "none",
                                  borderRadius: 999,
                                  padding: "8px 16px",
                                  fontSize: 12.5,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                  fontFamily: "'Inter', sans-serif",
                                  boxShadow: "0 4px 12px rgba(255,146,4,0.28)",
                                }}
                              >
                                <ClipboardCheck size={13} /> View Attendance
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default TeacherAttendanceList;