import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import StudentSidebar from "../components/StudentSlidebar";
import StudentTopBar from "../components/StudentTopBar";

import {
  Calendar3,
  Clock,
  Person,
  CameraVideo,
  BroadcastPin,
  HourglassSplit,
  CalendarX,
  MortarboardFill,
} from "react-bootstrap-icons";
import { formatClassLabel } from "../utils/classLevels";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single primary action ("Join live class").
// Navy is the real second accent — the Live status badge (with a pulsing
// dot), Upcoming/Ended badges via opacity tiers, icons, and the avatar.
// No bootstrap danger/primary/secondary, no black, no emoji.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function MyTimetable() {
  const [timetable, setTimetable] = useState([]);
  const [joinedSessionIds, setJoinedSessionIds] = useState(new Set());
  const [darkMode, setDarkMode] = useState(false);
  const [student, setStudent] = useState({
    fullName: "",
    profileImage: "",
  });

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadTimetable();
    loadProfile();

    const interval = setInterval(() => {
      loadTimetable();
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  const loadProfile = async () => {
    try {
      const email = localStorage.getItem("email");
      const res = await axios.get(`http://localhost:5000/api/profile/${email}`);
      setStudent(res.data.data);
    } catch (err) {
      console.log(err);
    }
  };

  const loadTimetable = async () => {
    try {
      const email = localStorage.getItem("email");
      const res = await axios.get(`http://localhost:5000/api/my-timetable/${email}`);
      setTimetable(res.data);
    } catch (err) {
      console.log(err);
    }
  };

  // Status logic
  const getStatus = (item) => {
    if (item.sessionStatus === "Cancelled") return "cancelled";

    const now = new Date();
    const start = new Date(`${item.date} ${item.startTime}`);
    const end = new Date(`${item.date} ${item.endTime}`);

    if (now >= start && now <= end) return "live";
    if (now > end) return "ended";
    return "upcoming";
  };

  // Per-tab record of which sessions are currently "joined" (survives a
  // refresh, unlike React state) — the value is the real Attendance _id,
  // resolved right after join via the existing, unmodified
  // GET /api/attendance/student/:studentId. Presence of the key is also
  // what lets a fresh mount recover from an unclean exit (see the effect
  // below): if the key is still there, the previous leave attempt never
  // got confirmed.
  const ATTENDANCE_STORAGE_PREFIX = "og_attendance_";

  // Guards against sending the same leave request twice (e.g. beforeunload
  // and pagehide both firing, or a click right as the tab is closing).
  const leftSessionsRef = useRef(new Set());

  // Event listeners registered once on mount would otherwise close over a
  // stale, empty joinedSessionIds from that first render — this ref always
  // has the current value.
  const joinedSessionIdsRef = useRef(joinedSessionIds);
  useEffect(() => {
    joinedSessionIdsRef.current = joinedSessionIds;
  }, [joinedSessionIds]);

  // window.open's return value lets us detect when the *popped-up* Meet tab
  // itself gets closed — this is the common real case (the student closes
  // the Meet tab, not this dashboard tab), and it's the one beforeunload/
  // pagehide/unmount below can never catch, since this tab never unloads
  // when only the Meet tab closes. .closed is one of the few properties
  // still readable on a cross-origin window reference.
  const meetWindowsRef = useRef({});
  const pollIntervalsRef = useRef({});

  const stopWatchingMeetWindow = (sessionId) => {
    if (pollIntervalsRef.current[sessionId]) {
      clearInterval(pollIntervalsRef.current[sessionId]);
      delete pollIntervalsRef.current[sessionId];
    }
    delete meetWindowsRef.current[sessionId];
  };

  const watchMeetWindow = (sessionId, win) => {
    if (!win) return; // popup blocked — nothing to watch, Leave button still works
    meetWindowsRef.current[sessionId] = win;

    pollIntervalsRef.current[sessionId] = setInterval(() => {
      if (win.closed) {
        stopWatchingMeetWindow(sessionId);
        sendLeave(sessionId);
        setJoinedSessionIds((prev) => {
          const next = new Set(prev);
          next.delete(sessionId);
          return next;
        });
      }
    }, 1500);
  };

  // Always the same PUT /api/sessions/:id/leave the existing Leave button
  // already used — leftAt/durationMinutes/final status are all computed by
  // the backend, never here. keepalive lets the request survive the page
  // actually unloading (a plain axios/fetch call can get killed mid-flight
  // during beforeunload/pagehide).
  const sendLeave = async (sessionId, { keepalive = false } = {}) => {
    if (leftSessionsRef.current.has(sessionId)) return;
    leftSessionsRef.current.add(sessionId);
    stopWatchingMeetWindow(sessionId);

    const studentId = localStorage.getItem("userId");

    try {
      if (keepalive) {
        await fetch(`http://localhost:5000/api/sessions/${sessionId}/leave`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentId }),
          keepalive: true,
        });
      } else {
        await axios.put(`http://localhost:5000/api/sessions/${sessionId}/leave`, { studentId });
      }
    } catch (err) {
      console.log(err);
    } finally {
      sessionStorage.removeItem(ATTENDANCE_STORAGE_PREFIX + sessionId);
    }
  };

  // On mount, recover from any session that was joined but never
  // successfully marked as left (e.g. the browser closed before a
  // keepalive request finished) — send the leave now instead of leaving it
  // stuck open on the backend.
  useEffect(() => {
    Object.keys(sessionStorage)
      .filter((key) => key.startsWith(ATTENDANCE_STORAGE_PREFIX))
      .forEach((key) => sendLeave(key.slice(ATTENDANCE_STORAGE_PREFIX.length)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Browser-level close/refresh/real-navigation triggers (beforeunload +
  // pagehide together, since pagehide is the more reliable of the two on
  // some mobile browsers). In-app navigation to a different route doesn't
  // fire either of these — that's covered by the cleanup function below,
  // which React runs on unmount.
  useEffect(() => {
    const handleUnload = () => {
      joinedSessionIdsRef.current.forEach((sessionId) => {
        sendLeave(sessionId, { keepalive: true });
      });
    };

    window.addEventListener("beforeunload", handleUnload);
    window.addEventListener("pagehide", handleUnload);

    return () => {
      window.removeEventListener("beforeunload", handleUnload);
      window.removeEventListener("pagehide", handleUnload);
      // Unmounting for any other reason (in-app navigation away from this
      // page) — the JS engine is still fully alive here, so a normal
      // request is fine, no keepalive needed.
      joinedSessionIdsRef.current.forEach((sessionId) => sendLeave(sessionId));
      // Safety sweep: sendLeave above already stops the poller for each
      // session it's called on, but clear anything left over too, so a
      // popup-close check can never keep firing after this page is gone.
      Object.values(pollIntervalsRef.current).forEach(clearInterval);
      pollIntervalsRef.current = {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleJoin = async (item) => {
    try {
      const studentId = localStorage.getItem("userId");
      const res = await axios.post(
        `http://localhost:5000/api/sessions/${item.sessionId}/join`,
        { studentId }
      );
      const meetWindow = window.open(res.data.meetingLink, "_blank");
      watchMeetWindow(item.sessionId, meetWindow);
      setJoinedSessionIds((prev) => new Set(prev).add(item.sessionId));
      leftSessionsRef.current.delete(item.sessionId);

      // Resolve the real attendance record id created by the join above —
      // via the existing, unmodified GET /api/attendance/student/:studentId
      // (no new backend endpoint, no change to /api/sessions/:id/join).
      let attendanceId = "";
      try {
        const attRes = await axios.get(`http://localhost:5000/api/attendance/student/${studentId}`);
        const match = (attRes.data?.data || []).find((r) => r.sessionId === item.sessionId);
        if (match) attendanceId = match._id;
      } catch (err) {
        console.log(err);
      }
      sessionStorage.setItem(ATTENDANCE_STORAGE_PREFIX + item.sessionId, attendanceId);
    } catch (err) {
      alert(err.response?.data?.message || "Unable to join this class right now.");
    }
  };

  const handleLeave = async (item) => {
    await sendLeave(item.sessionId);
    setJoinedSessionIds((prev) => {
      const next = new Set(prev);
      next.delete(item.sessionId);
      return next;
    });
    // Only shown for the explicit-click path — the student is definitely
    // still on the page to see it, unlike the unload/unmount triggers.
    alert("You've been marked as left.");
  };

  const getTimeRemaining = (date, startTime) => {
    const now = new Date();
    const start = new Date(`${date} ${startTime}`);

    const diff = start - now;
    if (diff <= 0) return null;

    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(minutes / 60);

    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    return `${minutes}m`;
  };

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

  const primaryBtn = { background: COLORS.primary, color: COLORS.white, border: "none", boxShadow: "0 6px 16px rgba(255,146,4,0.30)" };
  const ghostBtn = { background: t.surfaceSoft, color: t.textFaint, border: `1px solid ${t.border}` };

  const statusMeta = {
    live: { label: "Live", icon: BroadcastPin, bg: COLORS.navy, color: COLORS.white, pulse: true },
    upcoming: {
      label: "Upcoming",
      icon: HourglassSplit,
      bg: darkMode ? "rgba(255,255,255,0.14)" : "rgba(0,24,69,0.10)",
      color: darkMode ? COLORS.white : COLORS.navy,
    },
    ended: { label: "Ended", icon: CalendarX, bg: t.surfaceSoft, color: t.textFaint, border: `1px solid ${t.border}` },
    cancelled: { label: "Cancelled", icon: CalendarX, bg: "rgba(239,68,68,0.14)", color: "#ef4444" },
  };

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <StudentSidebar />

      <div className="flex-grow-1" style={{ background: t.page, minHeight: "100vh", overflowY: "auto", height: "100vh" }}>
        <div className="px-5">
          <StudentTopBar
            darkMode={darkMode}
            student={student}
            title="My timetable"
            subtitle="Your scheduled classes at a glance"
          />
        </div>

        {/* Content */}
        <div className="container-fluid p-4">
          {timetable.length === 0 ? (
            <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <Calendar3 size={40} color={t.textFaint} className="mb-3" />
              <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                No classes available
              </h6>
              <small style={{ color: t.textMuted }}>Your scheduled classes will appear here.</small>
            </div>
          ) : (
            <div className="row g-4">
              {timetable.map((item, index) => {
                const status = getStatus(item);
                const timeLeft = getTimeRemaining(item.date, item.startTime);
                const meta = statusMeta[status];

                return (
                  <div className="col-lg-6" key={index}>
                    <div className="rounded-4 h-100 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                      {/* Title + status */}
                      <div className="d-flex justify-content-between align-items-start mb-2">
                        <div>
                          <h5 className="fw-bold mb-0" style={{ color: t.text }}>
                            {item.subject}
                          </h5>

                          {/* Grade / batch of the class. The timetable API has
                              always returned grade + classType; the card just
                              never showed them, so two classes for different
                              grades of the same subject looked identical.
                              formatClassLabel renders "Grade 9" or
                              "2027 A/L Batch - Revision" and collapses the
                              doubled "Grade Grade 9" values in the data. */}
                          {item.grade && (
                            <span
                              className="d-inline-flex align-items-center gap-2 mt-2"
                              style={{
                                background: "rgba(255,146,4,0.12)",
                                color: "#d97600",
                                fontSize: "11px",
                                fontWeight: 700,
                                padding: "4px 12px",
                                borderRadius: 999,
                              }}
                            >
                              <MortarboardFill size={11} />
                              {formatClassLabel(item.grade, item.classType)}
                            </span>
                          )}
                        </div>

                        <span
                          className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1 flex-shrink-0"
                          style={{ background: meta.bg, color: meta.color, fontSize: "10.5px", border: meta.border }}
                        >
                          {meta.pulse && (
                            <span
                              className="rounded-circle"
                              style={{ width: "6px", height: "6px", background: COLORS.white, display: "inline-block" }}
                            />
                          )}
                          <meta.icon size={11} />
                          {meta.label}
                        </span>
                      </div>

                      {/* Countdown */}
                      {status === "upcoming" && timeLeft && (
                        <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "12.5px", color: t.textMuted }}>
                          <HourglassSplit size={13} color={COLORS.navy} />
                          <span className="fw-bold">Starts in {timeLeft}</span>
                        </div>
                      )}

                      <hr style={{ borderColor: t.border }} className="my-3" />

                      {/* Details */}
                      <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "13px", color: t.text }}>
                        <Person size={14} color={COLORS.navy} />
                        <span className="fw-bold">Teacher:</span>
                        <span style={{ color: t.textMuted }}>{item.teacher}</span>
                      </div>

                      <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "13px", color: t.text }}>
                        <Calendar3 size={14} color={COLORS.navy} />
                        <span className="fw-bold">Day:</span>
                        <span style={{ color: t.textMuted }}>{item.day}</span>
                      </div>

                      <div className="d-flex align-items-center gap-2 mb-3" style={{ fontSize: "13px", color: t.text }}>
                        <Clock size={14} color={COLORS.navy} />
                        <span className="fw-bold">Time:</span>
                        <span style={{ color: t.textMuted }}>
                          {item.startTime} - {item.endTime}
                        </span>
                      </div>

                      {/* Join / Leave buttons */}
                      <div className="d-flex gap-2">
                        <button
                          className="btn w-100 rounded-pill fw-bold border-0 d-flex align-items-center justify-content-center gap-2"
                          style={{ ...(status === "live" ? primaryBtn : ghostBtn), fontSize: "13.5px", padding: "10px" }}
                          disabled={status !== "live" || !item.sessionId}
                          onClick={() => handleJoin(item)}
                        >
                          <CameraVideo size={15} />
                          {status === "cancelled"
                            ? "Class cancelled"
                            : status === "live"
                            ? "Join live class"
                            : "Not available"}
                        </button>

                        {joinedSessionIds.has(item.sessionId) && (
                          <button
                            className="btn rounded-pill fw-bold border-0 flex-shrink-0"
                            style={{ ...ghostBtn, fontSize: "13.5px", padding: "10px 16px" }}
                            onClick={() => handleLeave(item)}
                          >
                            Leave
                          </button>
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
    </div>
  );
}

export default MyTimetable;