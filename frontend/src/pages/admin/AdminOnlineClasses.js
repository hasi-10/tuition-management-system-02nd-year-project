import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

import {
  PlusCircleFill,
  CameraVideoFill,
  BroadcastPin,
  CalendarCheckFill,
  CheckCircleFill,
  XCircleFill,
  PeopleFill,
  Search,
  XLg,
  TrashFill,
  Link45deg,
  PlayCircleFill,
  ClockFill,
  SlashCircleFill,
  CloudUpload,
} from "react-bootstrap-icons";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import { getSessionDisplayStatus } from "../../utils/sessionStatus";

const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F5F7FB",
  white: "#FFFFFF",
  red: "#ef4444",
  amber: "#f59e0b",
  indigo: "#4f46e5",
  sky: "#0ea5e9",
  green: "#10b981",
};

const STATUS_TABS = ["All", "Live", "Upcoming", "Ended", "Cancelled"];
// group order used when rendering the class list
const STATUS_ORDER = ["Live", "Upcoming", "Ended", "Cancelled"];

const CSS = `
  @keyframes oc-pulse { 0%,100%{ opacity:1 } 50%{ opacity:.35 } }
  @keyframes oc-glow {
    0%,100% { box-shadow: 0 0 0 4px rgba(239,68,68,.10), 0 10px 26px rgba(239,68,68,.12) }
    50%     { box-shadow: 0 0 0 6px rgba(239,68,68,.16), 0 12px 30px rgba(239,68,68,.22) }
  }
  .live-dot { animation: oc-pulse 1.4s ease-in-out infinite; }
  .oc-live { animation: oc-glow 2s ease-in-out infinite; }
  .oc-lift { transition: transform .16s ease, box-shadow .16s ease, border-color .16s ease; }
  .oc-lift:hover { transform: translateY(-3px); }
  .oc-btn { transition: transform .15s ease, filter .15s ease; }
  .oc-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.04); }
  .oc-btn:disabled { opacity: .6; cursor: not-allowed; }
  .oc-tab { transition: background .15s ease, color .15s ease, border-color .15s ease; }
  .oc-ico { transition: transform .15s ease, filter .15s ease; }
  .oc-ico:hover { transform: translateY(-1px); filter: brightness(1.03); }
`;

function AdminOnlineClasses() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [courses, setCourses] = useState([]);
  const [classes, setClasses] = useState([]);
  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] = useState("All");
  const [selectedGrade, setSelectedGrade] = useState("All Grades");
  const [modalOpen, setModalOpen] = useState(false);
  const [newClass, setNewClass] = useState({
    courseKey: "",
    date: "",
    startTime: "08:00",
    endTime: "09:30",
  });

  const [nowTick, setNowTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setNowTick((n) => n + 1), 10000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadClasses();
    const pollId = setInterval(() => loadClasses({ silent: true }), 20000);
    return () => clearInterval(pollId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadClasses = async (opts = {}) => {
    const { silent = false } = opts;
    if (!silent) setLoading(true);
    try {
      const coursesRes = await axios.get("http://localhost:5000/api/courses");
      setCourses(coursesRes.data || []);

      const flattened = [];

      await Promise.all(
        (coursesRes.data || []).map(async (course) => {
          try {
            const sessionsRes = await axios.get(
              `http://localhost:5000/api/sessions/course/${course._id}`
            );
            const sessions = sessionsRes.data.data || [];

            await Promise.all(
              sessions.map(async (session) => {
                let attendees = 0;
                try {
                  const attRes = await axios.get(
                    `http://localhost:5000/api/attendance-reports/session/${session._id}`
                  );
                  attendees = attRes.data.count || 0;
                } catch (err) {
                  attendees = 0;
                }

                flattened.push({
                  id: session._id,
                  sessionId: session._id,
                  courseId: course._id,
                  teacherId: course.teacherId,
                  subject: course.subject,
                  teacher: course.teacherName,
                  grade: course.grade,
                  classType: course.classType || null,
                  date: session.date,
                  startTime: session.startTime || course.startTime,
                  endTime: session.endTime || course.endTime,
                  meetingLink: session.meetingLink,
                  rawStatus: session.status,
                  attendees,
                  recordingUrl: session.recordingUrl
                    ? `http://localhost:5000/uploads/${session.recordingUrl}`
                    : null,
                });
              })
            );
          } catch (err) {
            // one course's sessions failing to load shouldn't blank the page
          }
        })
      );

      flattened.sort((a, b) => new Date(b.date) - new Date(a.date));
      setClasses(flattened);
    } catch (err) {
      console.log(err);
      if (!silent) setClasses([]);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const classesWithStatus = useMemo(
    () =>
      classes.map((c) => ({
        ...c,
        status: getSessionDisplayStatus({
          status: c.rawStatus,
          date: c.date,
          startTime: c.startTime,
          endTime: c.endTime,
        }),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [classes, nowTick]
  );

  const grades = ["All Grades", ...new Set(classes.map((c) => c.grade).filter(Boolean))];

  const filteredClasses = classesWithStatus.filter((c) => {
    const matchesSearch =
      c.subject.toLowerCase().includes(search.toLowerCase()) ||
      c.teacher.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusTab === "All" || c.status === statusTab;
    const matchesGrade = selectedGrade === "All Grades" || c.grade === selectedGrade;
    return matchesSearch && matchesStatus && matchesGrade;
  });

  const stats = useMemo(() => {
    const live = classesWithStatus.filter((c) => c.status === "Live").length;
    const upcoming = classesWithStatus.filter((c) => c.status === "Upcoming").length;
    const totalAttendees = classesWithStatus.reduce((sum, c) => sum + (c.attendees || 0), 0);
    return { total: classesWithStatus.length, live, upcoming, totalAttendees };
  }, [classesWithStatus]);

  const handleCopyLink = (link) => {
    navigator.clipboard.writeText(link);
    alert("Meeting link copied to clipboard!");
  };

  const handleJoin = (link) => {
    window.open(link, "_blank");
  };

  const handleCancel = async (c) => {
    const reason = window.prompt("Reason for cancelling this class (optional):", "");
    if (reason === null) return;

    try {
      await axios.put(`http://localhost:5000/api/sessions/${c.sessionId}/cancel`, { reason });
      alert("Class cancelled and students notified.");
      loadClasses();
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to cancel class.");
    }
  };

  const handleDelete = async (c) => {
    if (!window.confirm("Remove this online class permanently? This cannot be undone.")) return;

    try {
      await axios.delete(`http://localhost:5000/api/sessions/${c.sessionId}`);
      loadClasses();
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to delete class.");
    }
  };

  const courseOptions = courses.map((course) => ({
    key: `${course._id}`,
    label: `${course.teacherName} — ${course.subject} (${
      course.classType ? `${course.grade} – ${course.classType}` : course.grade
    })`,
    course,
  }));

  const handleAddClass = async () => {
    const selected = courseOptions.find((o) => o.key === newClass.courseKey);

    if (!selected) {
      alert("Please select a course.");
      return;
    }
    if (!newClass.date) {
      alert("Please pick a date.");
      return;
    }

    try {
      await axios.post("http://localhost:5000/api/sessions/schedule", {
        teacherId: selected.course.teacherId,
        grade: selected.course.grade,
        classType: selected.course.classType || null,
        date: newClass.date,
        startTime: newClass.startTime,
        endTime: newClass.endTime,
      });

      alert("Class scheduled successfully! Enrolled students have been notified.");
      setModalOpen(false);
      setNewClass({ courseKey: "", date: "", startTime: "08:00", endTime: "09:30" });
      loadClasses();
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to schedule class.");
    }
  };

  // ---- theme tokens ----
  const t = {
    page: darkMode ? "#050d22" : COLORS.bg,
    surface: darkMode ? "#0b1b3d" : COLORS.white,
    surfaceSoft: darkMode ? "#0f2249" : "#F6F8FC",
    border: darkMode ? "rgba(255,255,255,0.10)" : "rgba(0,24,69,0.09)",
    text: darkMode ? "#eef3ff" : "#0e1729",
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "rgba(0,24,69,0.38)",
    shadowSm: darkMode ? "0 2px 10px rgba(0,0,0,.4)" : "0 3px 12px rgba(10,22,40,.04)",
  };

  const fieldStyle = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const primaryBtn = { background: COLORS.primary, color: COLORS.white, border: "none", boxShadow: "0 8px 18px rgba(255,146,4,0.3)" };
  const navyBtn = { background: darkMode ? "rgba(255,255,255,0.14)" : COLORS.navy, color: COLORS.white, border: "none" };
  const ghostBtn = { background: t.surface, color: t.textMuted, border: `1px solid ${t.border}` };

  const statusTone = (status) => {
    if (status === "Live") return { bg: COLORS.red, color: COLORS.white, pulse: true, shadow: "0 4px 12px rgba(239,68,68,0.4)" };
    if (status === "Cancelled") return { bg: "rgba(239,68,68,0.12)", color: COLORS.red, icon: XCircleFill };
    if (status === "Ended") return { bg: t.surfaceSoft, color: t.textMuted, border: `1px solid ${t.border}`, icon: CheckCircleFill };
    return { bg: "rgba(245,158,11,0.14)", color: COLORS.amber, icon: CalendarCheckFill };
  };

  // color meta for the group section headers
  const groupMeta = {
    Live: { color: COLORS.red, soft: "rgba(239,68,68,0.12)" },
    Upcoming: { color: COLORS.amber, soft: "rgba(245,158,11,0.14)" },
    Ended: { color: t.textMuted, soft: t.surfaceSoft },
    Cancelled: { color: COLORS.red, soft: "rgba(239,68,68,0.12)" },
  };

  const statCards = [
    { label: "Live now", value: stats.live, icon: BroadcastPin, highlight: true, color: COLORS.red },
    { label: "Total online classes", value: stats.total, icon: CameraVideoFill, color: COLORS.indigo },
    { label: "Upcoming", value: stats.upcoming, icon: CalendarCheckFill, color: COLORS.amber },
    { label: "Total attendees", value: stats.totalAttendees, icon: PeopleFill, color: COLORS.sky },
  ];

  // ---------- one class card ----------
  const renderCard = (c) => {
    const tone = statusTone(c.status);
    const isLive = c.status === "Live";
    return (
      <div className="col-md-6 col-xl-4" key={c.id}>
        <div
          className={`oc-lift rounded-4 h-100${isLive ? " oc-live" : ""}`}
          style={{
            padding: 18,
            background: isLive ? `linear-gradient(0deg, rgba(239,68,68,0.05), rgba(239,68,68,0.05)), ${t.surface}` : t.surface,
            border: isLive ? "1.5px solid rgba(239,68,68,0.5)" : `1px solid ${t.border}`,
            boxShadow: isLive ? undefined : t.shadowSm,
          }}
        >
          <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
            <div style={{ minWidth: 0 }}>
              <h6 className="fw-bold mb-1 text-truncate" style={{ color: t.text, fontSize: 15.5 }}>{c.subject}</h6>
              <div className="d-flex align-items-center gap-1" style={{ fontSize: 12, color: t.textMuted }}>
                <PeopleFill size={11} style={{ opacity: 0.7 }} />
                <span className="text-truncate">{c.teacher}</span>
              </div>
            </div>
            <span
              className="d-inline-flex align-items-center gap-2 flex-shrink-0"
              style={{ background: tone.bg, color: tone.color, fontSize: 10.5, fontWeight: 800, borderRadius: 999, padding: "5px 11px", textTransform: "uppercase", letterSpacing: ".03em", border: tone.border, boxShadow: tone.shadow }}
            >
              {tone.pulse ? (
                <span className="live-dot" style={{ width: 7, height: 7, borderRadius: "50%", background: "#fff", display: "inline-block" }} />
              ) : (
                <tone.icon size={10} />
              )}
              {c.status}
            </span>
          </div>

          <div className="d-flex align-items-center gap-2 flex-wrap mb-3">
            <MortarboardBadge grade={c.classType ? `${c.grade} – ${c.classType}` : c.grade} navy={COLORS.navy} darkMode={darkMode} border={t.border} />
            <span className="d-flex align-items-center gap-1" style={{ fontSize: 11.5, color: t.textMuted, fontWeight: 600 }}>
              <ClockFill size={12} style={{ opacity: 0.7 }} />
              {c.startTime} – {c.endTime}
            </span>
          </div>

          <div className="d-flex align-items-center justify-content-between rounded-3 mb-3" style={{ background: t.surfaceSoft, border: `1px solid ${t.border}`, padding: "10px 14px" }}>
            <span className="d-flex align-items-center gap-2" style={{ fontSize: 12, color: t.textMuted, fontWeight: 600 }}>
              <PeopleFill size={13} />
              {c.attendees} attendee{c.attendees === 1 ? "" : "s"}
            </span>
            <span style={{ fontSize: 11, color: t.textFaint, fontWeight: 600 }}>{new Date(c.date).toLocaleDateString()}</span>
          </div>

          <div className="d-flex gap-2">
            {c.status === "Live" || c.status === "Upcoming" ? (
              <button
                className="oc-btn fw-bold d-inline-flex align-items-center justify-content-center gap-2 flex-grow-1"
                style={{ background: "linear-gradient(135deg,#10b981,#059669)", color: "#fff", border: "none", borderRadius: 11, padding: "9px", fontSize: 12.5, boxShadow: "0 6px 14px rgba(16,185,129,0.28)", cursor: "pointer" }}
                onClick={() => handleJoin(c.meetingLink)}
                disabled={!c.meetingLink}
              >
                <CameraVideoFill size={13} /> Join
              </button>
            ) : c.recordingUrl ? (
              <button
                className="oc-btn fw-bold d-inline-flex align-items-center justify-content-center gap-2 flex-grow-1"
                style={{ background: "linear-gradient(135deg,#0ea5e9,#0284c7)", color: "#fff", border: "none", borderRadius: 11, padding: "9px", fontSize: 12.5, boxShadow: "0 6px 14px rgba(14,165,233,0.28)", cursor: "pointer" }}
                onClick={() => handleJoin(c.recordingUrl)}
              >
                <PlayCircleFill size={13} /> Recording
              </button>
            ) : (
              <button className="fw-bold flex-grow-1" style={{ ...ghostBtn, borderRadius: 11, padding: "9px", fontSize: 12.5, cursor: "not-allowed" }} disabled>
                No recording
              </button>
            )}

            {c.meetingLink && (
              <button className="oc-ico d-grid" style={{ width: 38, height: 38, borderRadius: 11, border: "none", background: "rgba(14,165,233,0.12)", color: COLORS.sky, placeItems: "center", cursor: "pointer" }} title="Copy link" onClick={() => handleCopyLink(c.meetingLink)}>
                <Link45deg size={15} />
              </button>
            )}

            {(c.status === "Live" || c.status === "Upcoming") && (
              <button className="oc-ico d-grid" style={{ width: 38, height: 38, borderRadius: 11, border: "none", background: "rgba(245,158,11,0.14)", color: COLORS.amber, placeItems: "center", cursor: "pointer" }} title="Cancel class" onClick={() => handleCancel(c)}>
                <SlashCircleFill size={13} />
              </button>
            )}

            <button className="oc-ico d-grid" style={{ width: 38, height: 38, borderRadius: 11, border: "none", background: "rgba(239,68,68,0.12)", color: COLORS.red, placeItems: "center", cursor: "pointer" }} title="Delete" onClick={() => handleDelete(c)}>
              <TrashFill size={13} />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <style>{CSS}</style>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div className="col-lg-9 col-xl-10" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Online classes" subtitle="Monitor and manage all live and recorded sessions" />

          <div className="container-fluid p-4">
            {/* ================= STAT CARDS ================= */}
            <div className="row g-3 mb-4">
              {statCards.map((card, i) => (
                <div className="col-6 col-xl-3" key={i}>
                  <div
                    className="oc-lift rounded-4 h-100 d-flex justify-content-between align-items-center"
                    style={{
                      padding: "18px 20px",
                      background: card.highlight ? `linear-gradient(135deg, ${COLORS.red}, #f87171)` : t.surface,
                      border: card.highlight ? "none" : `1px solid ${t.border}`,
                      boxShadow: card.highlight ? "0 12px 26px rgba(239,68,68,0.28)" : t.shadowSm,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: card.highlight ? "rgba(255,255,255,0.9)" : t.textMuted }}>{card.label}</div>
                      <div className="fw-bold" style={{ fontSize: 28, letterSpacing: "-.02em", lineHeight: 1.1, marginTop: 4, color: card.highlight ? COLORS.white : t.text }}>{card.value}</div>
                    </div>
                    <div className="d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 46, height: 46, borderRadius: 13, background: card.highlight ? "rgba(255,255,255,0.22)" : `${card.color}1f` }}>
                      {card.highlight ? (
                        <span className="live-dot" style={{ width: 12, height: 12, borderRadius: "50%", background: "#fff", display: "inline-block" }} />
                      ) : (
                        <card.icon size={20} color={card.color} />
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ================= TOOLBAR ================= */}
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
              <div className="d-flex flex-wrap gap-2">
                {STATUS_TABS.map((tab) => {
                  const active = statusTab === tab;
                  return (
                    <button
                      key={tab}
                      className="oc-tab fw-bold"
                      style={{ fontSize: 12.5, padding: "8px 18px", borderRadius: 999, cursor: "pointer", ...(active ? navyBtn : ghostBtn) }}
                      onClick={() => setStatusTab(tab)}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>

              <div className="d-flex gap-2">
                <button
                  className="oc-btn fw-bold d-flex align-items-center gap-2"
                  style={{ ...ghostBtn, fontSize: 13, padding: "9px 20px", borderRadius: 999, cursor: "pointer" }}
                  onClick={() => navigate("/admin-upload-recording")}
                >
                  <CloudUpload size={15} />
                  Upload Recording
                </button>
                <button
                  className="oc-btn fw-bold d-flex align-items-center gap-2"
                  style={{ ...primaryBtn, fontSize: 13, padding: "9px 20px", borderRadius: 999, cursor: "pointer" }}
                  onClick={() => setModalOpen(true)}
                >
                  <PlusCircleFill size={15} />
                  Schedule class
                </button>
              </div>
            </div>

            <div className="d-flex flex-wrap gap-3 mb-4 align-items-center">
              <div className="position-relative flex-grow-1" style={{ minWidth: 260 }}>
                <Search className="position-absolute" size={15} style={{ top: "50%", left: 18, transform: "translateY(-50%)", color: t.textMuted }} />
                <input
                  type="text"
                  className="form-control rounded-pill ps-5 py-2"
                  placeholder="Search by subject or teacher..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ ...fieldStyle, fontSize: 13.5 }}
                />
              </div>

              <select
                className="form-select rounded-pill py-2"
                value={selectedGrade}
                onChange={(e) => setSelectedGrade(e.target.value)}
                style={{ ...fieldStyle, fontSize: 13, maxWidth: 180, cursor: "pointer" }}
              >
                {grades.map((grade) => (
                  <option key={grade} value={grade}>{grade}</option>
                ))}
              </select>
            </div>

            {/* ================= CLASS LIST (grouped by status) ================= */}
            {loading ? (
              <div className="text-center py-5" style={{ color: t.textMuted }}>Loading online classes...</div>
            ) : filteredClasses.length === 0 ? (
              <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
                <CameraVideoFill size={40} color={t.textFaint} className="mb-3" />
                <h6 className="fw-bold mb-1" style={{ color: t.text }}>No online classes found</h6>
                <small style={{ color: t.textMuted }}>Try adjusting your search or filters.</small>
              </div>
            ) : (
              STATUS_ORDER.map((s) => {
                const items = filteredClasses.filter((c) => c.status === s);
                if (items.length === 0) return null;
                const gm = groupMeta[s];
                return (
                  <div key={s} className="mb-4">
                    {/* section header */}
                    <div className="d-flex align-items-center gap-2 mb-3">
                      <span style={{ width: 11, height: 11, borderRadius: "50%", background: gm.color, boxShadow: s === "Live" ? `0 0 0 4px ${gm.soft}` : "none" }} />
                      <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase", color: gm.color }}>
                        {s === "Live" ? "Live now" : s}
                      </span>
                      <span style={{ fontSize: 11, fontWeight: 800, borderRadius: 999, padding: "2px 9px", background: gm.soft, color: gm.color }}>{items.length}</span>
                      <span style={{ flex: 1, height: 1, background: t.border }} />
                    </div>
                    <div className="row g-3">
                      {items.map(renderCard)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* ================= SCHEDULE CLASS MODAL ================= */}
      {modalOpen && (
        <div
          onMouseDown={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}
          style={{ position: "fixed", inset: 0, zIndex: 1050, background: "rgba(3,10,28,0.5)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
        >
          <div className="rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}`, width: "100%", maxWidth: 460, boxShadow: "0 24px 60px rgba(0,24,69,0.3)", overflow: "hidden" }}>
            <div className="d-flex justify-content-between align-items-center px-4 py-3" style={{ borderBottom: `1px solid ${t.border}` }}>
              <div>
                <h6 className="fw-bold mb-0" style={{ color: t.text }}>Schedule online class</h6>
                <small style={{ color: t.textMuted }}>Enrolled students are notified automatically.</small>
              </div>
              <button onClick={() => setModalOpen(false)} className="d-grid border-0" style={{ width: 32, height: 32, borderRadius: "50%", background: t.surfaceSoft, color: t.text, placeItems: "center", cursor: "pointer" }}>
                <XLg size={13} />
              </button>
            </div>

            <div className="p-4">
              {courseOptions.length === 0 ? (
                <div className="text-center py-4 rounded-4" style={{ background: t.surfaceSoft, color: t.textFaint, fontSize: 13 }}>
                  No active courses exist yet — assign a teacher a grade first.
                </div>
              ) : (
                <>
                  <div className="mb-3">
                    <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>Course</label>
                    <select className="form-select rounded-pill" value={newClass.courseKey} onChange={(e) => setNewClass({ ...newClass, courseKey: e.target.value })} style={fieldStyle}>
                      <option value="">Select a course</option>
                      {courseOptions.map((o) => (
                        <option key={o.key} value={o.key}>{o.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="mb-3">
                    <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>Date</label>
                    <input type="date" className="form-control rounded-pill" value={newClass.date} onChange={(e) => setNewClass({ ...newClass, date: e.target.value })} style={fieldStyle} />
                  </div>

                  <div className="row">
                    <div className="col-6 mb-3">
                      <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>Start time</label>
                      <input type="time" className="form-control rounded-pill" value={newClass.startTime} onChange={(e) => setNewClass({ ...newClass, startTime: e.target.value })} style={fieldStyle} />
                    </div>
                    <div className="col-6 mb-3">
                      <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>End time</label>
                      <input type="time" className="form-control rounded-pill" value={newClass.endTime} onChange={(e) => setNewClass({ ...newClass, endTime: e.target.value })} style={fieldStyle} />
                    </div>
                  </div>

                  <div className="d-flex gap-2 mt-2">
                    <button className="oc-btn fw-bold border-0 flex-grow-1" style={{ ...primaryBtn, borderRadius: 999, padding: "10px" }} onClick={handleAddClass}>Schedule class</button>
                    <button className="fw-bold" style={{ ...ghostBtn, borderRadius: 999, padding: "10px 18px", cursor: "pointer" }} onClick={() => setModalOpen(false)}>Cancel</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// small inline badge for grade
function MortarboardBadge({ grade, navy, darkMode, border }) {
  return (
    <span
      className="fw-bold"
      style={{
        borderRadius: 999,
        padding: "4px 10px",
        background: darkMode ? "rgba(255,255,255,0.10)" : "rgba(0,24,69,0.06)",
        color: darkMode ? "#FFFFFF" : navy,
        fontSize: 10.5,
        border: `1px solid ${border}`,
      }}
    >
      {grade}
    </span>
  );
}

export default AdminOnlineClasses;