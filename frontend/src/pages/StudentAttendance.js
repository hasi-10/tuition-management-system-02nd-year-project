import React, { useState, useEffect } from "react";
import axios from "axios";
import {
  Search,
  CalendarCheckFill,
  CheckCircleFill,
  ClockHistory,
  GraphUpArrow,
  ExclamationTriangleFill,
  PeopleFill,
  Clock,
  BoxArrowRight,
} from "react-bootstrap-icons";

import StudentSidebar from "../components/StudentSlidebar";
import StudentTopBar from "../components/StudentTopBar";
import API from "../services/api";

// ---- Brand tokens (Guru Online Institute) ----
const COLORS = {
  primary: "#FF9204",
  primaryDark: "#E67E00",
  navy: "#001845",
  navy2: "#0a2a63",
  bg: "#F8FAFC",
  white: "#FFFFFF",
  green: "#16a34a",
  red: "#ef4444",
  indigo: "#6366f1",
  muted: "#64748b",
};

// Status -> pill colour + icon. Present/Late/Left Early/Absent each get a
// tinted pill in the brand system (Late keeps the brand orange).
const STATUS_META = {
  Present: { fg: COLORS.green, bg: "rgba(22,163,74,.12)", Icon: CheckCircleFill },
  Late: { fg: COLORS.primaryDark, bg: "rgba(255,146,4,.14)", Icon: ClockHistory },
  "Left Early": { fg: COLORS.red, bg: "rgba(239,68,68,.12)", Icon: ExclamationTriangleFill },
  Absent: { fg: COLORS.muted, bg: "rgba(100,116,139,.14)", Icon: null },
};

const FILTERS = ["All", "Present", "Late", "Left Early", "Absent"];

// Gradient avatars per subject — deterministic so a subject always keeps
// the same colour.
const AVATAR_GRADIENTS = [
  "linear-gradient(135deg,#4f46e5,#6366f1)",
  "linear-gradient(135deg,#0ea5e9,#38bdf8)",
  "linear-gradient(135deg,#16a34a,#22c55e)",
  "linear-gradient(135deg,#FF9204,#E67E00)",
  "linear-gradient(135deg,#db2777,#f472b6)",
  "linear-gradient(135deg,#0891b2,#22d3ee)",
];
function avatarFor(name = "") {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 997;
  return AVATAR_GRADIENTS[h % AVATAR_GRADIENTS.length];
}
function initialsOf(name = "") {
  const clean = (name || "").replace(/[^A-Za-z0-9 ]/g, "").trim();
  if (!clean) return "?";
  return clean.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();
}

function StatusPill({ status }) {
  const cfg = STATUS_META[status] || STATUS_META.Absent;
  const Icon = cfg.Icon;
  return (
    <span
      className="rounded-pill fw-bold d-inline-flex align-items-center gap-1"
      style={{ background: cfg.bg, color: cfg.fg, fontSize: 11, padding: "5px 13px" }}
    >
      {Icon && <Icon size={10} />} {status}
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

const CSS = `
  .att-card { transition: transform .2s ease, box-shadow .2s ease; }
  .att-row { transition: background .15s ease; }
  .att-pill { transition: transform .15s ease, filter .15s ease; }
  .att-pill:hover { transform: translateY(-1px); }
`;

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

  // ---- theme tokens ----
  const t = {
    page: darkMode
      ? "linear-gradient(145deg,#00081a 0%,#050d22 100%)"
      : "linear-gradient(145deg,#F4F6FB 0%,#eef2f7 100%)",
    surface: darkMode ? "rgba(255,255,255,0.06)" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.04)" : "#FBFCFE",
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.09)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "#64748b",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "#94a3b8",
  };

  // circular progress ring geometry
  const R = 40;
  const CIRC = 2 * Math.PI * R;
  const dash = CIRC * (attendancePct / 100);

  const KpiTile = ({ icon, iconBg, iconColor, value, label, valueColor }) => (
    <div className="col-6 col-lg-3">
      <div className="att-card rounded-4 h-100 d-flex align-items-center gap-3" style={{ background: t.surface, border: `1px solid ${t.border}`, padding: "18px 20px", boxShadow: "0 6px 20px rgba(0,24,69,.05)" }}>
        <div className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0" style={{ width: 48, height: 48, background: iconBg, color: iconColor }}>
          {icon}
        </div>
        <div>
          <div className="fw-bold" style={{ fontSize: 24, lineHeight: 1, color: valueColor || t.text }}>{value}</div>
          <div style={{ fontSize: 12, color: t.textMuted, fontWeight: 600, marginTop: 5 }}>{label}</div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <style>{CSS}</style>
      <StudentSidebar />

      <div className="flex-grow-1" style={{ minHeight: "100vh", overflowY: "auto", height: "100vh", background: t.page }}>
        <div className="px-5">
          <StudentTopBar
            darkMode={darkMode}
            student={formData}
            title="Attendance"
            subtitle="Your class attendance history"
          />
        </div>

        <div className="container-fluid px-5 pt-4 pb-5">
          {loading ? (
            <div className="text-center py-5" style={{ color: t.textMuted }}>
              <div className="spinner-border mb-3" role="status" style={{ color: COLORS.primary }}>
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="mb-0">Loading your attendance history...</p>
            </div>
          ) : error ? (
            <div className="rounded-4 d-flex align-items-center gap-2 p-4" role="alert" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: COLORS.red }}>
              <ExclamationTriangleFill size={18} />
              <span style={{ fontWeight: 600 }}>{error}</span>
            </div>
          ) : (
            <>
              {/* ================= HERO with attendance ring ================= */}
              <div className="att-card rounded-4 p-4 mb-4 d-flex align-items-center gap-4 flex-wrap position-relative" style={{ background: t.surface, border: `1px solid ${t.border}`, overflow: "hidden", boxShadow: "0 10px 30px rgba(0,24,69,.05)" }}>
                <div aria-hidden style={{ position: "absolute", right: -60, top: -60, width: 220, height: 220, background: "radial-gradient(circle,rgba(255,146,4,.12),transparent 70%)" }} />
                <div className="d-flex align-items-center justify-content-center rounded-4 flex-shrink-0" style={{ width: 64, height: 64, background: `linear-gradient(135deg,${COLORS.navy},${COLORS.navy2})`, boxShadow: "0 10px 22px rgba(0,24,69,.28)" }}>
                  <CalendarCheckFill size={28} color="#fff" />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".14em", textTransform: "uppercase", color: COLORS.primaryDark }}>Class Attendance</div>
                  <h3 className="fw-bold mb-1" style={{ color: t.text, fontSize: 24, letterSpacing: "-.02em" }}>My Attendance</h3>
                  <p className="mb-0" style={{ color: t.textMuted, fontSize: 13.5 }}>Track every class you've joined, on time and in full.</p>
                </div>

                {/* progress ring */}
                <div className="ms-auto position-relative" style={{ width: 96, height: 96 }}>
                  <svg width="96" height="96" viewBox="0 0 96 96">
                    <circle cx="48" cy="48" r={R} fill="none" stroke={darkMode ? "rgba(255,255,255,.1)" : "rgba(0,24,69,.08)"} strokeWidth="10" />
                    <circle cx="48" cy="48" r={R} fill="none" stroke={COLORS.green} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${dash} ${CIRC}`} transform="rotate(-90 48 48)" />
                  </svg>
                  <div className="position-absolute d-flex flex-column align-items-center justify-content-center" style={{ inset: 0 }}>
                    <div className="fw-bold" style={{ fontSize: 23, lineHeight: 1, color: t.text }}>{attendancePct}%</div>
                    <div style={{ fontSize: 9.5, fontWeight: 700, color: t.textMuted, textTransform: "uppercase", letterSpacing: ".06em", marginTop: 3 }}>Attended</div>
                  </div>
                </div>
              </div>

              {/* ================= KPI tiles ================= */}
              <div className="row g-3 mb-4">
                <KpiTile
                  icon={<CalendarCheckFill size={22} />}
                  iconBg="rgba(0,24,69,.08)"
                  iconColor={COLORS.navy}
                  value={total}
                  label="Total Classes"
                />
                <KpiTile
                  icon={<CheckCircleFill size={22} />}
                  iconBg="rgba(22,163,74,.14)"
                  iconColor={COLORS.green}
                  value={presentCount}
                  valueColor={COLORS.green}
                  label="Present"
                />
                <KpiTile
                  icon={<ClockHistory size={22} />}
                  iconBg="rgba(255,146,4,.14)"
                  iconColor={COLORS.primary}
                  value={lateCount}
                  valueColor={COLORS.primaryDark}
                  label="Late Arrivals"
                />
                <KpiTile
                  icon={<GraphUpArrow size={22} />}
                  iconBg="rgba(99,102,241,.14)"
                  iconColor={COLORS.indigo}
                  value={`${attendancePct}%`}
                  valueColor={COLORS.indigo}
                  label="Attendance Rate"
                />
              </div>

              {/* ================= History panel ================= */}
              <div className="rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: "0 6px 20px rgba(0,24,69,.05)", overflow: "hidden" }}>
                <div className="d-flex align-items-center justify-content-between flex-wrap gap-3 p-4" style={{ borderBottom: `1px solid ${t.border}` }}>
                  <h5 className="fw-bold mb-0" style={{ color: t.text, fontSize: 16 }}>Attendance History</h5>

                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <div className="d-flex gap-2 flex-wrap">
                      {FILTERS.map((f) => {
                        const active = filter === f;
                        return (
                          <button
                            key={f}
                            type="button"
                            className="att-pill rounded-pill fw-bold"
                            onClick={() => setFilter(f)}
                            style={{
                              border: `1px solid ${active ? COLORS.navy : t.border}`,
                              background: active ? COLORS.navy : t.surfaceSoft,
                              color: active ? "#fff" : t.text,
                              fontSize: 12,
                              padding: "7px 15px",
                              cursor: "pointer",
                            }}
                          >
                            {f}
                          </button>
                        );
                      })}
                    </div>

                    <div className="position-relative">
                      <Search className="position-absolute" size={14} style={{ top: "50%", left: 14, transform: "translateY(-50%)", color: t.textMuted }} />
                      <input
                        type="text"
                        className="form-control rounded-pill"
                        placeholder="Search subject, grade, class type..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}`, fontSize: 12.5, paddingLeft: 38, width: 250 }}
                      />
                    </div>
                  </div>
                </div>

                {records.length === 0 ? (
                  <div className="text-center py-5" style={{ color: t.textMuted }}>
                    <PeopleFill size={34} className="mb-3" style={{ opacity: 0.5 }} />
                    <p className="mb-0">No attendance records yet.</p>
                  </div>
                ) : visible.length === 0 ? (
                  <div className="text-center py-5" style={{ color: t.textMuted }}>
                    <Search size={30} className="mb-3" style={{ opacity: 0.5 }} />
                    <p className="mb-0">No records match your search / filter.</p>
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table align-middle mb-0" style={{ fontSize: 13 }}>
                      <thead>
                        <tr>
                          {["Subject", "Grade", "Class Type", "Date", "Join", "Leave", "Duration", "Status"].map((h) => (
                            <th key={h} style={{ color: t.textMuted, fontWeight: 800, fontSize: 10.5, textTransform: "uppercase", letterSpacing: ".06em", border: "none", background: t.surfaceSoft, padding: "13px 20px" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {visible.map((r) => (
                          <tr key={r._id} className="att-row" style={{ borderTop: `1px solid ${t.border}` }}>
                            <td style={{ padding: "13px 20px" }}>
                              <div className="d-flex align-items-center gap-3">
                                <div className="d-flex align-items-center justify-content-center flex-shrink-0 fw-bold" style={{ width: 38, height: 38, borderRadius: 11, background: avatarFor(r.subject), color: "#fff", fontSize: 13 }}>
                                  {initialsOf(r.subject)}
                                </div>
                                <div style={{ minWidth: 0 }}>
                                  <div className="fw-bold" style={{ color: t.text, fontSize: 13.5 }}>{r.subject}</div>
                                  <small style={{ color: t.textMuted, fontSize: 11 }}>{r.grade}</small>
                                </div>
                              </div>
                            </td>
                            <td style={{ color: t.text, padding: "13px 20px" }}>{r.grade}</td>
                            <td style={{ color: t.textMuted, padding: "13px 20px" }}>{r.classType || "—"}</td>
                            <td style={{ color: t.text, padding: "13px 20px" }}>{formatDate(r.joinedAt)}</td>
                            <td style={{ padding: "13px 20px" }}>
                              {r.joinedAt ? (
                                <span className="d-inline-flex align-items-center gap-2 fw-semibold" style={{ color: t.text }}>
                                  <Clock size={12} color={COLORS.green} /> {formatTime(r.joinedAt)}
                                </span>
                              ) : (
                                <span style={{ color: t.textFaint }}>—</span>
                              )}
                            </td>
                            <td style={{ padding: "13px 20px" }}>
                              {r.leftAt ? (
                                <span className="d-inline-flex align-items-center gap-2 fw-semibold" style={{ color: t.text }}>
                                  <BoxArrowRight size={12} color={COLORS.muted} /> {formatTime(r.leftAt)}
                                </span>
                              ) : (
                                <span style={{ color: t.textFaint }}>—</span>
                              )}
                            </td>
                            <td style={{ fontWeight: 700, color: t.textMuted, padding: "13px 20px" }}>{r.durationMinutes != null ? `${r.durationMinutes} min` : "—"}</td>
                            <td style={{ padding: "13px 20px" }}><StatusPill status={r.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default StudentAttendance;