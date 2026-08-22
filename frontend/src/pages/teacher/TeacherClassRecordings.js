import React, { useState, useEffect } from "react";
import API from "../../services/api";
import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";

import {
  CameraReelsFill,
  CheckCircleFill,
  PlayFill,
  ClockHistory,
  MortarboardFill,
  ExclamationCircleFill,
  FileEarmarkPlayFill,
} from "react-bootstrap-icons";

const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  navy2: "#0a2a63",
  white: "#FFFFFF",
};
const GREEN = "#16a34a";
const AMBER = "#d97706";
const RED = "#e5262f";

// status -> accent color + soft bg (matches Recording.uploadStatus values)
const STATUS_STYLE = {
  READY: { color: GREEN, soft: "rgba(22,163,74,0.12)" },
  PROCESSING: { color: AMBER, soft: "rgba(217,119,6,0.14)" },
  FAILED: { color: RED, soft: "rgba(229,38,47,0.12)" },
};

// Falls back to YouTube's always-available static thumbnail URL scheme
// whenever a recording has no youtubeThumbnail saved.
const thumbnailFor = (recording) =>
  recording.youtubeThumbnail || `https://i.ytimg.com/vi/${recording.youtubeVideoId}/hqdefault.jpg`;

const CSS = `
  @keyframes rcFade { from { opacity: 0 } to { opacity: 1 } }
  @keyframes rcPop  { from { opacity: 0; transform: translateY(12px) scale(.98) } to { opacity: 1; transform: none } }
  @keyframes rcSpin { to { transform: rotate(360deg) } }
  .rc-lift { transition: transform .16s ease, box-shadow .16s ease, border-color .16s ease; }
  .rc-lift:hover { transform: translateY(-2px); }
  .rc-row { transition: border-color .15s ease, box-shadow .15s ease; }
  .rc-row:hover { border-color: rgba(0,24,69,.16); box-shadow: 0 6px 18px rgba(0,24,69,.06); }
  .rc-btn { transition: transform .16s ease, box-shadow .16s ease, filter .16s ease; }
  .rc-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.03); }
  .rc-btn:disabled { opacity: .55; cursor: not-allowed; }
  .rc-icon { transition: border-color .15s ease, color .15s ease, transform .15s ease; }
  .rc-icon:hover { transform: translateY(-1px); }
  .rc-drop { transition: border-color .18s ease, background .18s ease; }
  .rc-spin { animation: rcSpin 1.4s linear infinite; }
  .rc-input:focus { border-color: ${COLORS.primary} !important; box-shadow: 0 0 0 3px rgba(255,146,4,.15) !important; }
`;

function TeacherClassRecordings() {
  const darkMode = localStorage.getItem("theme") === "dark";

  // This page is READ-ONLY. Everything that belonged to the old teacher
  // upload flow (the modal, its form state, the upload/delete handlers and
  // the teacher's own subject/id used to tag an upload) is gone — recordings
  // are published by the admin now.
  const [recordings, setRecordings] = useState([]);
  const [loadingRecordings, setLoadingRecordings] = useState(true);
  const [classFilter, setClassFilter] = useState("All Classes");

  // Connecting the YouTube channel is an ADMIN action now, so this page no
  // longer tracks or displays connection state at all.

  // The teacher's subject/id used to be fetched here purely to tag an upload.
  // Nothing on this page uploads any more, and the recordings list is scoped
  // server-side from the JWT, so the lookup is gone.

  // Goes through the shared API instance, not bare axios: GET /api/recordings
  // now requires a JWT and returns ONLY this teacher's recordings, scoped
  // server-side from the token. Bare axios sends no Authorization header, so
  // it would simply 401 — and the old call returned every teacher's uploads.
  const loadRecordings = async () => {
    try {
      const res = await API.get("/recordings");
      setRecordings(res.data?.recordings || []);
    } catch (err) {
      console.log(err);
    } finally {
      setLoadingRecordings(false);
    }
  };

  useEffect(() => {
    loadRecordings();
  }, []);

  // ---- theme tokens ----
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
  const iconBtn = { width: 36, height: 36, borderRadius: 11, background: t.surfaceSoft, border: `1px solid ${t.borderStrong}`, color: t.text, display: "grid", placeItems: "center", cursor: "pointer" };
  const gradePillStyle = { fontSize: 11.5, fontWeight: 700, background: t.surfaceSoft, border: `1px solid ${t.border}`, borderRadius: 999, padding: "3px 9px", color: t.text };

  // ---- derived stats ----
  const total = recordings.length;
  const readyCount = recordings.filter((r) => r.uploadStatus === "READY").length;
  const processingCount = recordings.filter((r) => r.uploadStatus === "PROCESSING").length;
  const coursesCovered = new Set(recordings.map((r) => `${r.grade}|${r.classType || ""}`)).size;

  // ---- class filter (built from the recordings already loaded, so it
  // needs no extra API call and can only ever offer classes that really
  // have recordings) ----
  const classLabelOf = (r) =>
    `${r.subject || "Class"} – ${r.grade}${r.classType ? ` – ${r.classType}` : ""}`;

  const classOptions = [...new Set(recordings.map(classLabelOf))].sort();

  const visibleRecordings =
    classFilter === "All Classes"
      ? recordings
      : recordings.filter((r) => classLabelOf(r) === classFilter);

  const StatCard = ({ icon, iconBg, iconColor, value, label }) => (
    <div className="col-6 col-md-3">
      <div className="rc-lift rounded-4 p-3 h-100" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
        <div className="d-flex align-items-center justify-content-center rounded-3 mb-3" style={{ width: 40, height: 40, background: iconBg, color: iconColor }}>
          {icon}
        </div>
        <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-.03em", color: t.text, lineHeight: 1 }}>{value}</div>
        <div style={{ fontSize: 12.5, fontWeight: 600, color: t.textMuted, marginTop: 5 }}>{label}</div>
      </div>
    </div>
  );

  const StatusPill = ({ status }) => {
    const s = STATUS_STYLE[status] || { color: t.textMuted, soft: t.surfaceSoft };
    return (
      <span className="d-inline-flex align-items-center gap-2" style={{ background: s.soft, color: s.color, fontSize: 11, fontWeight: 800, borderRadius: 999, padding: "5px 11px", textTransform: "uppercase", letterSpacing: ".02em" }}>
        {status === "PROCESSING" ? (
          <ClockHistory size={12} className="rc-spin" />
        ) : status === "FAILED" ? (
          <ExclamationCircleFill size={12} />
        ) : (
          <span style={{ width: 7, height: 7, borderRadius: "50%", background: "currentColor" }} />
        )}
        {status}
      </span>
    );
  };

  return (
    <div className="d-flex" style={{ minHeight: "100vh", background: pageBg }}>
      <style>{CSS}</style>
      <TeacherSidebar />

      <div className="flex-grow-1" style={{ minHeight: "100vh" }}>
        <TeacherTopNavbar title="Class Recordings" />

        {/* maxWidth was capped at 1160px, which left a wide empty gutter on
            both sides on normal screens. The content now fills the space
            between the sidebar and the right edge, and stays responsive
            because it is still a fluid container. */}
        <div className="container-fluid p-4">
          {/* ---- stats ---- */}
          <div className="row g-3 mb-4">
            <StatCard icon={<CameraReelsFill size={20} />} iconBg="rgba(255,146,4,0.14)" iconColor={COLORS.primary} value={total} label="Total recordings" />
            <StatCard icon={<CheckCircleFill size={20} />} iconBg="rgba(22,163,74,0.14)" iconColor={GREEN} value={readyCount} label="Ready to watch" />
            <StatCard icon={<ClockHistory size={20} />} iconBg="rgba(217,119,6,0.14)" iconColor={AMBER} value={processingCount} label="Processing" />
            <StatCard icon={<MortarboardFill size={20} />} iconBg="rgba(99,102,241,0.14)" iconColor="#6366f1" value={coursesCovered} label="Courses covered" />
          </div>

          {/* ---- list ---- */}
          <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
              <div>
                <h5 className="fw-bold mb-1 d-flex align-items-center gap-2" style={{ color: t.text }}>
                  <CameraReelsFill color={COLORS.primary} /> Your recordings
                </h5>
                <small style={{ color: t.textMuted }}>
                  Recordings the admin has published for your classes
                </small>
              </div>
              {/* View-only. Recordings are published by the admin, so there is
                  no upload button and no "Connect YouTube" action here — a
                  teacher sees the recordings the admin has added for them. */}
            </div>

            {/* ---- CLASS FILTER (above the cards) ---- */}
            {!loadingRecordings && recordings.length > 0 && (
              <div className="d-flex align-items-center gap-2 flex-wrap mb-4">
                <label className="fw-bold mb-0" style={{ fontSize: 12.5, color: t.text }}>Class</label>
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  style={{
                    fontSize: 13,
                    color: t.text,
                    background: t.surfaceSoft,
                    border: `1px solid ${t.borderStrong}`,
                    borderRadius: 12,
                    padding: "9px 14px",
                    outline: "none",
                    minWidth: 260,
                  }}
                >
                  <option value="All Classes">All Classes</option>
                  {classOptions.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>

                {classFilter !== "All Classes" && (
                  <button
                    className="rc-btn"
                    onClick={() => setClassFilter("All Classes")}
                    style={{ ...pill, background: t.surfaceSoft, color: t.text, border: `1px solid ${t.borderStrong}`, fontSize: 12.5, padding: "9px 16px" }}
                  >
                    Clear
                  </button>
                )}

                <span className="ms-auto" style={{ fontSize: 12, color: t.textMuted }}>
                  Showing {visibleRecordings.length} of {recordings.length}
                </span>
              </div>
            )}

            {loadingRecordings ? (
              <div className="text-center rounded-4" style={{ background: t.surfaceSoft, color: t.textFaint, padding: "44px 20px", border: `1px dashed ${t.borderStrong}` }}>
                <p className="mb-0" style={{ fontSize: 13 }}>Loading recordings…</p>
              </div>
            ) : recordings.length === 0 ? (
              <div className="text-center rounded-4" style={{ background: t.surfaceSoft, color: t.textFaint, padding: "44px 20px", border: `1px dashed ${t.borderStrong}` }}>
                <FileEarmarkPlayFill size={34} style={{ opacity: 0.7, marginBottom: 10 }} />
                <p className="mb-0" style={{ fontSize: 13 }}>No recordings uploaded yet.</p>
              </div>
            ) : visibleRecordings.length === 0 ? (
              <div className="text-center rounded-4" style={{ background: t.surfaceSoft, color: t.textFaint, padding: "44px 20px", border: `1px dashed ${t.borderStrong}` }}>
                <FileEarmarkPlayFill size={34} style={{ opacity: 0.7, marginBottom: 10 }} />
                <p className="mb-0" style={{ fontSize: 13 }}>No recordings for “{classFilter}”.</p>
              </div>
            ) : (
              visibleRecordings.map((r) => (
                <div key={r._id} className="rc-row d-flex align-items-center gap-3 flex-wrap rounded-4 p-3 mb-3" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  {/* thumbnail */}
                  <div className="flex-shrink-0" style={{ width: 120, height: 68, borderRadius: 12, position: "relative", overflow: "hidden", background: COLORS.navy }}>
                    <img
                      src={thumbnailFor(r)}
                      alt={r.title}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      onError={(e) => { e.currentTarget.style.display = "none"; }}
                    />
                  </div>

                  {/* meta */}
                  <div style={{ flex: 1, minWidth: 180 }}>
                    <div className="fw-bold" style={{ fontSize: 15, color: t.text }}>{r.title}</div>
                    <div className="d-flex align-items-center gap-2 flex-wrap mt-2">
                      <span style={gradePillStyle}>{r.subject}</span>
                      <span style={{ width: 4, height: 4, borderRadius: "50%", background: t.textFaint }} />
                      <span style={gradePillStyle}>{r.classType ? `${r.grade} – ${r.classType}` : r.grade}</span>
                    </div>
                  </div>

                  <StatusPill status={r.uploadStatus} />

                  <div style={{ fontSize: 12, color: t.textMuted, fontWeight: 600, minWidth: 96, textAlign: "right" }}>
                    {new Date(r.uploadedAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}
                  </div>

                  <div className="d-flex align-items-center gap-2 flex-shrink-0">
                    <button
                      title="Watch on YouTube"
                      className="rc-icon"
                      style={iconBtn}
                      onClick={() => window.open(`https://www.youtube.com/watch?v=${r.youtubeVideoId}`, "_blank", "noopener,noreferrer")}
                    >
                      <PlayFill size={16} />
                    </button>
                    {/* No Remove button: a teacher does not manage recordings,
                        only watches them. Deleting is an admin action. */}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default TeacherClassRecordings;