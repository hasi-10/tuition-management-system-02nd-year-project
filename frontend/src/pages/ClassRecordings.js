import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  CameraReelsFill,
  BellFill,
  PlayCircleFill,
  PlayFill,
  EyeFill,
  Calendar3,
  CheckCircleFill,
  CollectionPlayFill,
  LockFill,
  ArrowLeft,
  XLg,
} from "react-bootstrap-icons";

import StudentSidebar from "../components/StudentSlidebar";
import profile from "../assets/profile.png";

const COLORS = {
  primary: "#2f6bff",
  primaryDark: "#1e50d8",
  ink: "#0a1f44",
  green: "#16a34a",
  purple: "#8b5cf6",
  red: "#e5262f",
};

// thumbnail gradients chosen deterministically per recording
const THUMBS = [
  "linear-gradient(135deg,#667eea,#764ba2)",
  "linear-gradient(135deg,#2f6bff,#22d3ee)",
  "linear-gradient(135deg,#0ea5e9,#6366f1)",
  "linear-gradient(135deg,#8b5cf6,#ec4899)",
];
const thumbFor = (id) => {
  const n = String(id || "").split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return THUMBS[n % THUMBS.length];
};

const CSS = `
  @keyframes crFade { from { opacity: 0 } to { opacity: 1 } }
  .cr-lift { transition: transform .16s ease, box-shadow .16s ease; }
  .cr-lift:hover { transform: translateY(-3px); box-shadow: 0 16px 34px rgba(10,31,68,.12); }
  .cr-nav { transition: background .15s ease, color .15s ease; }
  .cr-nav:hover { background: rgba(255,255,255,.09); color:#fff; }
  .cr-btn { transition: transform .16s ease, filter .16s ease; }
  .cr-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.04); }
  .cr-play { transition: transform .16s ease; }
  .cr-rec:hover .cr-play { transform: scale(1.06); }
`;

function ClassRecordings() {
  const navigate = useNavigate();
  const studentId = localStorage.getItem("userId");

  const [recordings, setRecordings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [playingRecording, setPlayingRecording] = useState(null);

  useEffect(() => {
    loadRecordings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadRecordings = async () => {
    setLoading(true);
    try {
      const res = await axios.get(
        `http://localhost:5000/api/sessions/student/${studentId}/recordings`
      );
      setRecordings(res.data.data || []);
    } catch (err) {
      console.log(err);
      setRecordings([]);
    } finally {
      setLoading(false);
    }
  };

  const handleWatch = (recording) => {
    if (recording.viewsRemaining <= 0) {
      alert("You've already watched this recording 3 times.");
      return;
    }
    setPlayingRecording(recording);
  };

  const handleVideoError = () => {
    alert("Unable to play this recording — you may have reached the 3-view limit, or you're no longer enrolled in this course.");
    setPlayingRecording(null);
    loadRecordings();
  };

  const handleClosePlayer = () => {
    setPlayingRecording(null);
    loadRecordings();
  };

  // ---- derived stats ----
  const stats = [
    { icon: <CameraReelsFill size={26} />, value: String(recordings.length), label: "Total Recordings", subLabel: "Available to you", grad: "linear-gradient(135deg,#2f6bff,#5b8cff)" },
    { icon: <CheckCircleFill size={26} />, value: String(recordings.filter((r) => r.viewsRemaining === 0).length), label: "Fully Watched", subLabel: "Used all 3 views", grad: "linear-gradient(135deg,#16a34a,#34d17b)" },
    { icon: <EyeFill size={26} />, value: String(recordings.reduce((sum, r) => sum + (r.viewCount || 0), 0)), label: "Total Views Used", subLabel: "Across all recordings", grad: "linear-gradient(135deg,#8b5cf6,#a78bfa)" },
  ];

  return (
    <div className="d-flex" style={{ minHeight: "100vh", background: "#EEF2F8" }}>
      <style>{CSS}</style>

      {/* ===================== SIDEBAR ===================== */}
      <StudentSidebar />

      {/* ===================== MAIN ===================== */}
      <div className="flex-grow-1" style={{ minHeight: "100vh", overflowY: "auto" }}>
        {/* top navbar */}
          <div className="bg-white px-4 px-lg-5 py-3 d-flex justify-content-between align-items-center" style={{ boxShadow: "0 1px 0 rgba(10,31,68,.08)" }}>
            <div>
              <h2 className="fw-bold mb-0" style={{ color: COLORS.ink, fontSize: 21 }}>Class Recordings</h2>
              <small style={{ color: "rgba(10,31,68,.6)" }}>Watch and learn from your class recordings anytime.</small>
            </div>

            <div className="d-flex align-items-center gap-3">
              <div className="d-grid" style={{ width: 42, height: 42, borderRadius: 12, background: "#F5F7FC", border: "1px solid rgba(10,31,68,.09)", placeItems: "center", position: "relative", cursor: "pointer" }}>
                <BellFill size={18} color={COLORS.ink} />
                <span style={{ position: "absolute", top: 9, right: 11, width: 8, height: 8, borderRadius: "50%", background: COLORS.red, border: "2px solid #fff" }} />
              </div>
              <img src={profile} alt="profile" style={{ width: 44, height: 44, borderRadius: "50%", objectFit: "cover" }} />
              <div>
                <div className="fw-bold" style={{ fontSize: 14, color: COLORS.ink }}>User</div>
                <div style={{ fontSize: 11.5, color: "rgba(10,31,68,.6)" }}>Student</div>
              </div>
            </div>
          </div>

          {/* page content */}
          <div className="container-fluid p-4" style={{ background: "#EEF2F8", minHeight: "calc(100vh - 80px)" }}>
            {/* stats */}
            <div className="row g-3 mb-4">
              {stats.map((stat, i) => (
                <div key={i} className="col-md-4">
                  <div className="rounded-4 p-4 h-100 d-flex justify-content-between align-items-start" style={{ background: "#fff", border: "1px solid rgba(10,31,68,.08)", boxShadow: "0 6px 20px rgba(10,31,68,.05)" }}>
                    <div>
                      <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: "-.03em", lineHeight: 1, color: COLORS.ink }}>{stat.value}</div>
                      <div className="fw-bold" style={{ fontSize: 13.5, color: COLORS.ink, marginTop: 8 }}>{stat.label}</div>
                      <div style={{ fontSize: 12, color: "rgba(10,31,68,.6)", marginTop: 2 }}>{stat.subLabel}</div>
                    </div>
                    <div className="d-grid" style={{ width: 54, height: 54, borderRadius: 15, background: stat.grad, color: "#fff", placeItems: "center" }}>
                      {stat.icon}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* recordings panel */}
            <div className="rounded-4 p-4" style={{ background: "#fff", border: "1px solid rgba(10,31,68,.08)", boxShadow: "0 8px 24px rgba(10,31,68,.05)" }}>
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
                <h3 className="fw-bold mb-0" style={{ color: COLORS.ink, fontSize: 18 }}>Recent Recordings</h3>
                <button className="cr-btn" style={{ background: "transparent", color: COLORS.primary, border: `1.5px solid ${COLORS.primary}`, borderRadius: 999, padding: "9px 20px", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
                  View All
                </button>
              </div>

              {loading ? (
                <div className="text-center py-5" style={{ color: "rgba(10,31,68,.5)" }}>Loading recordings...</div>
              ) : recordings.length === 0 ? (
                <div className="text-center py-5" style={{ animation: "crFade .2s ease" }}>
                  <CollectionPlayFill size={42} style={{ color: "rgba(10,31,68,.3)", marginBottom: 12 }} />
                  <h6 className="fw-bold mb-1" style={{ color: COLORS.ink }}>No recordings available yet</h6>
                  <p className="mb-0" style={{ fontSize: 13, color: "rgba(10,31,68,.6)" }}>Recordings your teachers upload will show up here.</p>
                </div>
              ) : (
                <div className="row g-4">
                  {recordings.map((recording) => {
                    const noViews = recording.viewsRemaining <= 0;
                    const pct = Math.min(100, ((recording.viewCount || 0) / 3) * 100);
                    return (
                      <div key={recording.sessionId} className="col-md-6 col-lg-4">
                        <div className="cr-rec cr-lift rounded-4 h-100 d-flex flex-column" style={{ background: "#fff", border: "1px solid rgba(10,31,68,.08)", overflow: "hidden", boxShadow: "0 4px 14px rgba(10,31,68,.04)" }}>
                          {/* thumbnail */}
                          <div
                            style={{ height: 168, position: "relative", display: "grid", placeItems: "center", background: thumbFor(recording.sessionId), cursor: noViews ? "not-allowed" : "pointer" }}
                            onClick={() => !noViews && handleWatch(recording)}
                          >
                            <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 50% 40%, transparent, rgba(0,0,0,.18))" }} />
                            <span
                              className="d-flex align-items-center gap-1"
                              style={{ position: "absolute", top: 12, right: 12, zIndex: 1, background: noViews ? "rgba(229,38,47,.92)" : "rgba(0,0,0,.6)", color: "#fff", fontSize: 11.5, fontWeight: 700, borderRadius: 999, padding: "5px 11px" }}
                            >
                              {noViews ? <LockFill size={12} /> : <EyeFill size={12} />}
                              {recording.viewsRemaining} view{recording.viewsRemaining !== 1 ? "s" : ""} left
                            </span>
                            <div className="cr-play d-grid" style={{ width: 60, height: 60, borderRadius: "50%", background: noViews ? "rgba(255,255,255,.35)" : "rgba(255,255,255,.92)", placeItems: "center", position: "relative", zIndex: 1, boxShadow: "0 8px 24px rgba(0,0,0,.25)" }}>
                              {noViews ? <LockFill size={24} color="rgba(11,57,196,.55)" /> : <PlayFill size={30} color="#0b39c4" style={{ marginLeft: 3 }} />}
                            </div>
                          </div>

                          {/* body */}
                          <div className="p-3 flex-grow-1">
                            <div className="fw-bold" style={{ fontSize: 16, color: COLORS.ink }}>{recording.teacher}</div>
                            <div className="fw-bold" style={{ fontSize: 13, color: COLORS.primary, marginTop: 1 }}>{recording.subject}</div>

                            <div className="d-flex justify-content-between align-items-center" style={{ fontSize: 12, color: "rgba(10,31,68,.6)", fontWeight: 500, marginTop: 12 }}>
                              <span className="d-inline-flex align-items-center gap-1"><Calendar3 size={12} />{new Date(recording.date).toLocaleDateString()}</span>
                              <span>Watched {recording.viewCount}/3</span>
                            </div>

                            <div style={{ height: 6, borderRadius: 999, background: "#F1F4FA", overflow: "hidden", marginTop: 10 }}>
                              <div style={{ height: "100%", width: `${pct}%`, borderRadius: 999, background: noViews ? "linear-gradient(90deg,#94a3b8,#cbd5e1)" : "linear-gradient(90deg,#2f6bff,#5b8cff)" }} />
                            </div>

                            <span style={{ display: "inline-block", fontSize: 11, fontWeight: 700, borderRadius: 999, padding: "4px 10px", background: "rgba(47,107,255,.12)", color: COLORS.primary, marginTop: 12 }}>
                              {recording.classType ? `${recording.grade} – ${recording.classType}` : recording.grade}
                            </span>
                          </div>

                          {/* footer */}
                          <div className="p-3 pt-0">
                            <button
                              className="cr-btn w-100 d-inline-flex align-items-center justify-content-center gap-2"
                              disabled={noViews}
                              onClick={() => handleWatch(recording)}
                              style={{
                                border: noViews ? "1px solid rgba(10,31,68,.1)" : "none",
                                borderRadius: 12, padding: 11, fontWeight: 800, fontSize: 14,
                                background: noViews ? "#F5F7FC" : "linear-gradient(135deg,#2f6bff,#1e50d8)",
                                color: noViews ? "rgba(10,31,68,.4)" : "#fff",
                                boxShadow: noViews ? "none" : "0 8px 18px rgba(47,107,255,.3)",
                                cursor: noViews ? "not-allowed" : "pointer",
                              }}
                            >
                              {noViews ? <LockFill size={15} /> : <PlayCircleFill size={16} />}
                              {noViews ? "No views left" : "Watch"}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* back button */}
            <div className="d-flex justify-content-end mt-4">
              <button
                className="cr-btn d-inline-flex align-items-center gap-2"
                style={{ background: "#fff", color: COLORS.ink, border: "1px solid rgba(10,31,68,.14)", borderRadius: 999, padding: "11px 26px", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}
                onClick={() => navigate("/studentdashboard")}
              >
                <ArrowLeft size={16} /> Back to Dashboard
              </button>
            </div>
          </div>
        </div>

      {/* ===================== VIDEO PLAYER MODAL (sibling of sidebar/main) ===================== */}
      {playingRecording && (
        <div
          onMouseDown={(e) => { if (e.target === e.currentTarget) handleClosePlayer(); }}
          style={{ position: "fixed", inset: 0, zIndex: 1060, background: "rgba(0,0,0,0.86)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, animation: "crFade .2s ease" }}
        >
          <div style={{ width: "100%", maxWidth: 920 }}>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <div className="text-white">
                <span className="fw-bold" style={{ fontSize: 16 }}>{playingRecording.subject}</span>
                <span style={{ color: "rgba(255,255,255,.6)", fontSize: 13, marginLeft: 10 }}>{playingRecording.teacher}</span>
              </div>
              <button
                onClick={handleClosePlayer}
                className="d-grid"
                style={{ width: 36, height: 36, borderRadius: "50%", background: "#fff", border: "none", placeItems: "center", cursor: "pointer" }}
              >
                <XLg size={15} color={COLORS.ink} />
              </button>
            </div>
            <video
              key={playingRecording.sessionId}
              src={`http://localhost:5000/api/sessions/${playingRecording.sessionId}/recording?studentId=${studentId}`}
              controls
              controlsList="nodownload noremoteplayback"
              onContextMenu={(e) => e.preventDefault()}
              onError={handleVideoError}
              autoPlay
              style={{ width: "100%", borderRadius: 14, background: "#000" }}
            />
            <small className="d-block mt-2" style={{ color: "rgba(255,255,255,.55)" }}>
              Views remaining after this playback: {Math.max(0, playingRecording.viewsRemaining - 1)}/3. Downloading is disabled.
            </small>
          </div>
        </div>
      )}
    </div>
  );
}

export default ClassRecordings;