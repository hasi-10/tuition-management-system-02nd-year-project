import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import API from "../../services/api";
import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";

import {
  ClipboardDataFill,
  ArrowLeft,
  Search,
  EyeFill,
  LockFill,
  UnlockFill,
  PersonVideo,
  PeopleFill,
  CameraReelsFill,
  ExclamationTriangleFill,
  ClockHistory,
} from "react-bootstrap-icons";

// Recording Records — the watch log behind Class Recordings.
//
// One row per STUDENT per RECORDING: which teacher's video it is, who watched
// it, how many of their allowed views they have used, when they last watched,
// and whether they are now locked out.
//
// A student gets 3 views of a recording. When those run out the row turns red
// and "Give access again" grants a fresh set — the count is NOT reset, so the
// page keeps showing everything they have actually watched ("4 of 6") and
// every grant stays on the record.

const COLORS = { primary: "#FF9204", navy: "#001845", white: "#FFFFFF" };
const GREEN = "#16a34a";
const AMBER = "#d97706";
const RED = "#e5262f";

const CSS = `
  @keyframes rrFade { from { opacity: 0 } to { opacity: 1 } }
  .rr-lift { transition: transform .16s ease, box-shadow .16s ease; }
  .rr-lift:hover { transform: translateY(-2px); }
  .rr-row { transition: background .12s ease; }
  .rr-btn { transition: transform .16s ease, filter .16s ease; }
  .rr-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.04); }
  .rr-btn:disabled { opacity: .5; cursor: not-allowed; }
  .rr-input:focus { border-color: ${COLORS.primary} !important; box-shadow: 0 0 0 3px rgba(255,146,4,.15) !important; }
`;

const fmtDate = (d) =>
  d ? new Date(d).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";

function AdminRecordingRecords() {
  const navigate = useNavigate();
  const darkMode = localStorage.getItem("theme") === "dark";

  const [records, setRecords] = useState([]);
  const [defaultMax, setDefaultMax] = useState(3);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [teacherFilter, setTeacherFilter] = useState("All Teachers");
  const [statusFilter, setStatusFilter] = useState("All");
  const [granting, setGranting] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await API.get("/recordings/watch-records");
      setRecords(res.data?.records || []);
      setDefaultMax(res.data?.defaultMaxViews || 3);
    } catch (err) {
      console.log(err);
      setError(err.response?.data?.message || "Could not load the watch records.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const giveAccessAgain = async (row) => {
    const key = `${row.recordingId}-${row.studentId}`;
    if (!window.confirm(
      `Give ${row.studentName} ${defaultMax} more views of "${row.recordingTitle}"?`
    )) return;

    setGranting(key);
    try {
      const res = await API.post(
        `/recordings/watch-records/${row.recordingId}/${row.studentId}/grant`,
        { views: defaultMax }
      );
      const d = res.data?.data || {};
      // Patched in place rather than refetching the whole table, so the row the
      // admin is looking at updates immediately without the list jumping.
      setRecords((list) =>
        list.map((r) =>
          r.recordingId === row.recordingId && r.studentId === row.studentId
            ? {
                ...r,
                maxViews: d.maxViews ?? r.maxViews,
                viewsRemaining: d.viewsRemaining ?? r.viewsRemaining,
                extraViewsGranted: d.extraViewsGranted ?? r.extraViewsGranted,
                limitReached: (d.viewsRemaining ?? 1) <= 0,
                grantCount: (r.grantCount || 0) + 1,
                lastGrantedAt: new Date().toISOString(),
              }
            : r
        )
      );
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Could not grant access. Please try again.");
    } finally {
      setGranting("");
    }
  };

  // ---- theme ----
  const t = {
    surface: darkMode ? "#0b1b3d" : COLORS.white,
    surfaceSoft: darkMode ? "#0f2249" : "#F6F8FC",
    border: darkMode ? "rgba(255,255,255,0.09)" : "rgba(0,24,69,0.09)",
    borderStrong: darkMode ? "rgba(255,255,255,0.16)" : "rgba(0,24,69,0.14)",
    text: darkMode ? "#eef3ff" : "#0b1f42",
    textMuted: darkMode ? "rgba(255,255,255,0.62)" : "rgba(11,31,66,0.60)",
    textFaint: darkMode ? "rgba(255,255,255,0.42)" : "rgba(11,31,66,0.40)",
    shadowSm: darkMode ? "0 1px 2px rgba(0,0,0,.4)" : "0 4px 14px rgba(0,24,69,.05)",
  };
  const pageBg = darkMode
    ? "#050d22"
    : "radial-gradient(900px 380px at 90% -6%, rgba(255,146,4,.10), transparent 60%), #EEF2F9";

  const pill = { display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 800, borderRadius: 999, fontFamily: "inherit", cursor: "pointer" };
  const primaryBtn = { background: COLORS.primary, color: "#fff", border: "none", boxShadow: "0 10px 22px rgba(255,146,4,0.3)" };
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.borderStrong}` };
  const inputStyle = { fontSize: 13.5, color: t.text, background: t.surfaceSoft, border: `1px solid ${t.borderStrong}`, borderRadius: 12, padding: "9px 13px", outline: "none", fontFamily: "inherit" };
  const chip = { fontSize: 11.5, fontWeight: 700, background: t.surfaceSoft, border: `1px solid ${t.border}`, borderRadius: 999, padding: "3px 9px", color: t.text, whiteSpace: "nowrap" };

  // ---- derived ----
  const teacherOptions = useMemo(
    () => ["All Teachers", ...[...new Set(records.map((r) => r.teacherName))].sort()],
    [records]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (teacherFilter !== "All Teachers" && r.teacherName !== teacherFilter) return false;
      if (statusFilter === "Locked out" && !r.limitReached) return false;
      if (statusFilter === "Still has views" && r.limitReached) return false;
      if (statusFilter === "Re-granted" && !(r.grantCount > 0)) return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        (r.studentEmail || "").toLowerCase().includes(q) ||
        r.recordingTitle.toLowerCase().includes(q) ||
        r.teacherName.toLowerCase().includes(q) ||
        (r.grade || "").toLowerCase().includes(q) ||
        (r.subject || "").toLowerCase().includes(q)
      );
    });
  }, [records, search, teacherFilter, statusFilter]);

  const totalViews = records.reduce((s, r) => s + (r.viewCount || 0), 0);
  const lockedOut = records.filter((r) => r.limitReached).length;
  const distinctStudents = new Set(records.map((r) => String(r.studentId))).size;
  const distinctRecordings = new Set(records.map((r) => String(r.recordingId))).size;

  const StatCard = ({ icon, iconBg, iconColor, value, label }) => (
    <div className="col-6 col-lg-3">
      <div className="rr-lift rounded-4 p-3 h-100 d-flex align-items-center gap-3" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
        <div style={{ width: 44, height: 44, borderRadius: 14, background: iconBg, color: iconColor, display: "grid", placeItems: "center" }}>{icon}</div>
        <div>
          <div className="fw-bold" style={{ fontSize: 20, color: t.text, lineHeight: 1 }}>{value}</div>
          <small style={{ color: t.textMuted, fontSize: 12 }}>{label}</small>
        </div>
      </div>
    </div>
  );

  return (
    <div className="d-flex" style={{ minHeight: "100vh", background: pageBg }}>
      <style>{CSS}</style>
      <AdminSidebar />

      <div className="flex-grow-1" style={{ minWidth: 0 }}>
        <AdminTopNavbar title="Recording Records" />

        <div className="container-fluid p-4">
          <button
            className="rr-btn d-flex align-items-center gap-2 mb-3"
            style={{ ...pill, ...ghostBtn, fontSize: 13, padding: "9px 18px" }}
            onClick={() => navigate("/admin-class-recordings")}
          >
            <ArrowLeft size={14} /> Back to Class Recordings
          </button>

          <div className="row g-3 mb-4">
            <StatCard icon={<EyeFill size={20} />} iconBg="rgba(255,146,4,0.14)" iconColor={COLORS.primary} value={totalViews} label="Total views used" />
            <StatCard icon={<PeopleFill size={20} />} iconBg="rgba(99,102,241,0.14)" iconColor="#6366f1" value={distinctStudents} label="Students watching" />
            <StatCard icon={<CameraReelsFill size={20} />} iconBg="rgba(22,163,74,0.14)" iconColor={GREEN} value={distinctRecordings} label="Recordings watched" />
            <StatCard icon={<LockFill size={20} />} iconBg="rgba(229,38,47,0.14)" iconColor={RED} value={lockedOut} label="Used all their views" />
          </div>

          <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
              <div>
                <h5 className="fw-bold mb-1 d-flex align-items-center gap-2" style={{ color: t.text }}>
                  <ClipboardDataFill color={COLORS.primary} /> Who watched what
                </h5>
                <small style={{ color: t.textMuted }}>
                  Each student gets {defaultMax} views per recording. Re-open one when they run out.
                </small>
              </div>

              <div className="d-flex align-items-center gap-2 flex-wrap">
                <div className="position-relative">
                  <Search size={13} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: t.textFaint }} />
                  <input
                    className="rr-input"
                    style={{ ...inputStyle, paddingLeft: 32, minWidth: 240 }}
                    placeholder="Search student, recording, teacher…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select className="rr-input" style={inputStyle} value={teacherFilter} onChange={(e) => setTeacherFilter(e.target.value)}>
                  {teacherOptions.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
                <select className="rr-input" style={inputStyle} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  {["All", "Locked out", "Still has views", "Re-granted"].map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            </div>

            {error && (
              <div className="d-flex align-items-center gap-2 rounded-3 p-3 mb-3" style={{ background: "rgba(229,38,47,0.08)", border: "1px solid rgba(229,38,47,0.25)" }}>
                <ExclamationTriangleFill color={RED} size={16} />
                <small style={{ color: RED, fontWeight: 600 }}>{error}</small>
              </div>
            )}

            {loading ? (
              <div className="text-center py-5" style={{ color: t.textMuted }}>Loading watch records…</div>
            ) : records.length === 0 ? (
              <div className="text-center py-5">
                <ClipboardDataFill size={34} color={t.textFaint} />
                <div className="fw-bold mt-3" style={{ color: t.text }}>No one has watched a recording yet</div>
                <small style={{ color: t.textMuted }}>
                  A row appears here the first time a student opens a recording.
                </small>
              </div>
            ) : visible.length === 0 ? (
              <div className="text-center py-5" style={{ color: t.textMuted }}>No records match your filters.</div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="table align-middle mb-0" style={{ color: t.text, minWidth: 940 }}>
                  <thead>
                    <tr style={{ fontSize: 12, color: t.textMuted, textTransform: "uppercase", letterSpacing: ".04em" }}>
                      <th style={{ background: "transparent", borderColor: t.border }}>Student</th>
                      <th style={{ background: "transparent", borderColor: t.border }}>Recording</th>
                      <th style={{ background: "transparent", borderColor: t.border }}>Teacher</th>
                      <th style={{ background: "transparent", borderColor: t.border }}>Views used</th>
                      <th style={{ background: "transparent", borderColor: t.border }}>Last watched</th>
                      <th style={{ background: "transparent", borderColor: t.border }}>Status</th>
                      <th style={{ background: "transparent", borderColor: t.border }} />
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((r) => {
                      const key = `${r.recordingId}-${r.studentId}`;
                      const pct = r.maxViews ? Math.min(100, (r.viewCount / r.maxViews) * 100) : 0;
                      return (
                        <tr key={r._id} className="rr-row" style={{ borderColor: t.border }}>
                          <td style={{ background: "transparent", borderColor: t.border }}>
                            <div className="fw-bold" style={{ fontSize: 13.5 }}>{r.studentName}</div>
                            <small style={{ color: t.textMuted, fontSize: 11.5 }}>{r.studentEmail}</small>
                          </td>

                          <td style={{ background: "transparent", borderColor: t.border }}>
                            <div className="fw-bold text-truncate" style={{ fontSize: 13, maxWidth: 230 }}>{r.recordingTitle}</div>
                            <div className="d-flex gap-1 mt-1 flex-wrap">
                              <span style={chip}>{r.subject}</span>
                              <span style={chip}>{r.grade}{r.classType ? ` · ${r.classType}` : ""}</span>
                            </div>
                          </td>

                          <td style={{ background: "transparent", borderColor: t.border }}>
                            <span className="d-inline-flex align-items-center gap-2" style={{ fontSize: 13 }}>
                              <PersonVideo size={14} color={t.textMuted} /> {r.teacherName}
                            </span>
                          </td>

                          <td style={{ background: "transparent", borderColor: t.border, minWidth: 150 }}>
                            <div className="fw-bold" style={{ fontSize: 13 }}>
                              {r.viewCount} of {r.maxViews}
                              {r.extraViewsGranted > 0 && (
                                <span style={{ color: AMBER, fontWeight: 700, fontSize: 11.5 }}>
                                  {" "}(+{r.extraViewsGranted} granted)
                                </span>
                              )}
                            </div>
                            <div style={{ height: 6, borderRadius: 999, background: t.surfaceSoft, overflow: "hidden", marginTop: 5 }}>
                              <div style={{ width: `${pct}%`, height: "100%", background: r.limitReached ? RED : COLORS.primary }} />
                            </div>
                          </td>

                          <td style={{ background: "transparent", borderColor: t.border }}>
                            <small style={{ color: t.textMuted }}>{fmtDate(r.lastViewedAt)}</small>
                            {r.grantCount > 0 && (
                              <div className="d-flex align-items-center gap-1 mt-1" style={{ color: AMBER, fontSize: 11 }}>
                                <ClockHistory size={11} />
                                re-opened {r.grantCount}×
                              </div>
                            )}
                          </td>

                          <td style={{ background: "transparent", borderColor: t.border }}>
                            {r.limitReached ? (
                              <span className="d-inline-flex align-items-center gap-1" style={{ fontSize: 11.5, fontWeight: 800, color: RED, background: "rgba(229,38,47,0.12)", borderRadius: 999, padding: "4px 10px" }}>
                                <LockFill size={11} /> Used all views
                              </span>
                            ) : (
                              <span className="d-inline-flex align-items-center gap-1" style={{ fontSize: 11.5, fontWeight: 800, color: GREEN, background: "rgba(22,163,74,0.12)", borderRadius: 999, padding: "4px 10px" }}>
                                <UnlockFill size={11} /> {r.viewsRemaining} left
                              </span>
                            )}
                          </td>

                          <td style={{ background: "transparent", borderColor: t.border, textAlign: "right" }}>
                            <button
                              className="rr-btn d-inline-flex align-items-center gap-2"
                              style={{
                                ...pill,
                                ...(r.limitReached ? primaryBtn : ghostBtn),
                                fontSize: 12,
                                padding: "8px 14px",
                              }}
                              disabled={granting === key}
                              onClick={() => giveAccessAgain(r)}
                              title={`Grant ${defaultMax} more views of this recording`}
                            >
                              <UnlockFill size={13} />
                              {granting === key ? "Granting…" : "Give access again"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminRecordingRecords;
