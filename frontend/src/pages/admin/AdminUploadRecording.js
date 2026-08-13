import React, { useState, useRef, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import API from "../../services/api";

import {
  ArrowLeft,
  CloudUpload,
  CameraVideo,
  CameraVideoFill,
  Calendar3,
  Clock,
  XLg,
  ChevronDown,
  CheckCircleFill,
  MortarboardFill,
} from "react-bootstrap-icons";

// Same brand palette/tokens as TeacherUploadRecording.js — this page is
// the Admin equivalent of that exact flow, restyled only with the Admin
// sidebar/navbar as required (no Teacher components used here).
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  navy2: "#0a2a63",
  white: "#FFFFFF",
};
const GREEN = "#16a34a";
const RED = "#e5262f";

const MAX_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB

const CSS = `
  @keyframes urFade { from { opacity: 0 } to { opacity: 1 } }
  @keyframes urPop  { from { opacity: 0; transform: translateY(10px) } to { opacity: 1; transform: none } }
  .ur-btn  { transition: transform .16s ease, box-shadow .16s ease, filter .16s ease; }
  .ur-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.03); }
  .ur-btn:disabled { opacity: .55; cursor: not-allowed; }
  .ur-drop { transition: border-color .18s ease, background .18s ease; }
  .ur-select:focus { border-color: ${COLORS.primary} !important; box-shadow: 0 0 0 3px rgba(255,146,4,.15) !important; }
  .ur-back:hover { color: ${COLORS.primary} !important; }
`;

function bytesToSize(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i ? 1 : 0)} ${units[i]}`;
}

// Admin version of TeacherUploadRecording.js — same upload flow, same
// backend endpoint (POST /api/sessions/:id/recording), same Recording
// data (ClassSession.recordingUrl) — nothing duplicated. The one real
// difference: Teacher arrives here already knowing which course/sessions
// it's for (passed via location.state from TeacherClasses.js); Admin has
// no single "my courses" scope, so this page loads every course's
// sessions itself (same existing endpoints TeacherClasses.js/
// AdminOnlineClasses.js already use: GET /api/courses,
// GET /api/sessions/course/:courseId) and lets the Admin pick from the
// full list.
function AdminUploadRecording() {
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef(null);

  // Optional convenience: if a caller ever navigates here with a specific
  // session pre-selected (location.state.sessionId), it's honored — but
  // unlike the Teacher page, this is never required to load the picker.
  const preselectedId = location.state?.sessionId || "";

  const darkMode = localStorage.getItem("theme") === "dark";

  const [loadingSessions, setLoadingSessions] = useState(true);
  const [sessionOptions, setSessionOptions] = useState([]);
  const [selectedId, setSelectedId] = useState(preselectedId);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    loadSessionOptions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadSessionOptions = async () => {
    setLoadingSessions(true);
    try {
      const coursesRes = await API.get("/courses");
      const courses = coursesRes.data || [];

      const perCourse = await Promise.all(
        courses.map(async (course) => {
          try {
            const sRes = await API.get(`/sessions/course/${course._id}`);
            const sessions = sRes.data.data || [];
            return sessions.map((s) => ({ ...s, course }));
          } catch (err) {
            return [];
          }
        })
      );

      const flattened = perCourse
        .flat()
        .sort((a, b) => new Date(b.date) - new Date(a.date));

      setSessionOptions(flattened);
    } catch (err) {
      console.log(err);
      setSessionOptions([]);
    } finally {
      setLoadingSessions(false);
    }
  };

  const activeEntry = useMemo(
    () => sessionOptions.find((s) => s._id === selectedId) || null,
    [sessionOptions, selectedId]
  );
  const activeSession = activeEntry;
  const course = activeEntry?.course || {};

  // ---- theme tokens (identical to TeacherUploadRecording.js) ----
  const t = {
    page: darkMode ? "#050d22" : "#F4F6FB",
    surface: darkMode ? "#0b1b3d" : COLORS.white,
    surfaceSoft: darkMode ? "#0f2249" : "#F8FAFC",
    border: darkMode ? "rgba(255,255,255,0.09)" : "rgba(0,24,69,0.09)",
    borderStrong: darkMode ? "rgba(255,255,255,0.16)" : "rgba(0,24,69,0.14)",
    text: darkMode ? "#eef3ff" : "#0b1f42",
    textMuted: darkMode ? "rgba(255,255,255,0.64)" : "rgba(11,31,66,0.62)",
    textFaint: darkMode ? "rgba(255,255,255,0.42)" : "rgba(11,31,66,0.40)",
    shadowSm: darkMode ? "0 1px 2px rgba(0,0,0,.4)" : "0 4px 16px rgba(0,24,69,.05)",
  };

  const primaryBtn = { background: COLORS.primary, color: "#fff", border: "none", boxShadow: "0 10px 24px rgba(255,146,4,0.32)" };
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.borderStrong}` };
  const btnBase = { display: "inline-flex", alignItems: "center", gap: 8, fontFamily: "inherit", fontWeight: 800, fontSize: 14, borderRadius: 999, padding: "13px 26px", cursor: "pointer" };

  const backToClasses = () => navigate("/admin-online-classes");
  const gradeText = course.classType ? `${course.grade} – ${course.classType}` : course.grade;

  const sessionLabel = (s) => {
    const d = s.date ? new Date(s.date).toLocaleDateString() : "";
    const time = s.startTime ? ` · ${s.startTime}-${s.endTime}` : "";
    const recorded = s.recordingUrl ? " • has recording" : "";
    return `${s.course.subject} – ${s.course.grade}${s.course.classType ? ` (${s.course.classType})` : ""}  |  ${d}${time}${recorded}`;
  };

  const validateAndSet = (f) => {
    setError("");
    if (!f) return;
    if (!f.type.startsWith("video/")) {
      setError("Please choose a video file (MP4, MOV, WebM or MKV).");
      return;
    }
    if (f.size > MAX_BYTES) {
      setError("That file is larger than the 2 GB limit.");
      return;
    }
    setFile(f);
    setDone(false);
    setProgress(0);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (uploading) return;
    validateAndSet(e.dataTransfer.files?.[0]);
  };

  const handleUpload = async () => {
    if (!activeSession?._id) {
      setError("Please choose which class this recording is for.");
      return;
    }
    if (!title.trim()) {
      setError("Please give this recording a title.");
      return;
    }
    if (!file) {
      setError("Choose a video file first.");
      return;
    }

    const form = new FormData();
    form.append("recording", file);
    form.append("title", title.trim());
    form.append("description", description.trim());

    setUploading(true);
    setProgress(0);
    setError("");

    try {
      // Same endpoint, same controller, same ClassSession.recordingUrl
      // field Teacher uploads use — the backend now authorizes both
      // teacher and admin roles (requireAuth + requireRole), read from
      // the real JWT this shared API instance attaches, not a client flag.
      await API.post(
        `/sessions/${activeSession._id}/recording`,
        form,
        {
          headers: { "Content-Type": "multipart/form-data" },
          onUploadProgress: (e) => {
            if (e.total) setProgress(Math.round((e.loaded * 100) / e.total));
          },
        }
      );
      setDone(true);
    } catch (err) {
      console.log(err);
      setError(err.response?.data?.message || "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const htag = {
    display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600,
    background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.16)",
    borderRadius: 999, padding: "5px 12px", color: "#fff",
  };

  const Step = ({ n, title, desc }) => (
    <div className="d-flex gap-3 mb-3">
      <div className="d-grid flex-shrink-0" style={{ width: 30, height: 30, borderRadius: 10, background: "rgba(255,146,4,0.14)", color: COLORS.primary, fontWeight: 800, fontSize: 13, placeItems: "center" }}>
        {n}
      </div>
      <div>
        <div className="fw-bold" style={{ fontSize: 13, color: t.text }}>{title}</div>
        <div style={{ fontSize: 12, color: t.textMuted, marginTop: 1, lineHeight: 1.45 }}>{desc}</div>
      </div>
    </div>
  );

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <style>{CSS}</style>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div className="col-lg-9 col-xl-10" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Upload Recording" subtitle="Add a class recording for students, on behalf of any teacher" />

          <div className="container-fluid p-4">
            <div>
              {/* back */}
              <button
                onClick={backToClasses}
                className="ur-back d-inline-flex align-items-center gap-2 border-0 mb-3"
                style={{ background: "none", color: t.textMuted, fontSize: 13, fontWeight: 600, cursor: "pointer" }}
              >
                <ArrowLeft size={16} /> Back to Admin Classes
              </button>

              {/* ---------- HERO ---------- */}
              <div
                className="rounded-4 p-4 mb-4"
                style={{
                  position: "relative", overflow: "hidden", color: "#fff",
                  background: `linear-gradient(120deg, ${COLORS.navy} 0%, ${COLORS.navy2} 60%, #123a7e 100%)`,
                }}
              >
                <div
                  style={{
                    position: "absolute", right: -40, top: -60, width: 240, height: 240, borderRadius: "50%",
                    background: "radial-gradient(circle, rgba(255,146,4,.5), transparent 60%)", filter: "blur(8px)",
                  }}
                />
                <div className="d-flex align-items-center gap-3 flex-wrap" style={{ position: "relative", zIndex: 1 }}>
                  <div
                    className="d-grid flex-shrink-0"
                    style={{ width: 56, height: 56, borderRadius: 16, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.18)", placeItems: "center" }}
                  >
                    <CameraVideoFill size={26} color="#fff" />
                  </div>
                  <div>
                    <h2 className="fw-bold mb-0" style={{ fontSize: 21, letterSpacing: "-.02em" }}>
                      {course.subject || "Class"} — Class Recording
                    </h2>
                    <div className="d-flex gap-2 flex-wrap mt-2">
                      {gradeText && (
                        <span style={htag}><MortarboardFill size={13} /> {gradeText}</span>
                      )}
                      {activeSession?.date && (
                        <span style={htag}><Calendar3 size={13} /> {new Date(activeSession.date).toLocaleDateString()}</span>
                      )}
                      {activeSession?.startTime && (
                        <span style={htag}><Clock size={13} /> {activeSession.startTime} – {activeSession.endTime}</span>
                      )}
                    </div>
                  </div>
                  <div
                    className="ms-auto d-none d-sm-block"
                    style={{ background: COLORS.primary, color: "#fff", fontWeight: 800, fontSize: 12, borderRadius: 999, padding: "8px 16px", boxShadow: "0 8px 20px rgba(255,146,4,.35)" }}
                  >
                    {done ? "Uploaded" : file ? "Ready to upload" : "Add a video"}
                  </div>
                </div>
              </div>

              {/* ---------- GRID ---------- */}
              <div className="row g-4">
                {/* MAIN */}
                <div className="col-lg-7">
                  <div className="rounded-4 p-4 h-100" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
                    {done ? (
                      <div className="text-center py-4" style={{ animation: "urPop .25s ease" }}>
                        <div className="d-flex align-items-center justify-content-center rounded-circle mx-auto mb-3" style={{ width: 72, height: 72, background: "rgba(22,163,74,0.14)", color: GREEN }}>
                          <CheckCircleFill size={38} />
                        </div>
                        <h4 className="fw-bold mb-1" style={{ color: t.text }}>Recording uploaded!</h4>
                        <p style={{ color: t.textMuted, fontSize: 13.5 }}>
                          Students can now watch <strong>{title || file?.name}</strong>.
                        </p>
                        <div className="d-flex gap-2 justify-content-center mt-3">
                          <button className="ur-btn" style={{ ...btnBase, ...primaryBtn }} onClick={backToClasses}>Back to Admin Classes</button>
                          <button className="ur-btn" style={{ ...btnBase, ...ghostBtn }} onClick={() => { setFile(null); setDone(false); setProgress(0); setTitle(""); setDescription(""); }}>Upload another</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <h5 className="fw-bold mb-1" style={{ fontSize: 15, color: t.text }}>Upload video</h5>
                        <div style={{ fontSize: 12, color: t.textMuted, marginBottom: 18 }}>
                          Choose the class this belongs to, then drop in the recording.
                        </div>

                        {/* session picker — always shown (Admin has no single "my classes" scope) */}
                        <div className="mb-4">
                          <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>
                            Select Class Session
                          </label>
                          {loadingSessions ? (
                            <div className="rounded-3" style={{ background: t.surfaceSoft, color: t.textFaint, fontSize: 13, padding: "14px 16px", border: `1px dashed ${t.borderStrong}` }}>
                              Loading class sessions…
                            </div>
                          ) : sessionOptions.length === 0 ? (
                            <div className="rounded-3" style={{ background: t.surfaceSoft, color: t.textFaint, fontSize: 13, padding: "14px 16px", border: `1px dashed ${t.borderStrong}` }}>
                              No class sessions exist yet.
                            </div>
                          ) : (
                            <div style={{ position: "relative" }}>
                              <select
                                className="ur-select"
                                value={selectedId}
                                onChange={(e) => setSelectedId(e.target.value)}
                                style={{
                                  width: "100%", appearance: "none", WebkitAppearance: "none", fontFamily: "inherit",
                                  fontSize: 13.5, fontWeight: 600, color: t.text, background: t.surfaceSoft,
                                  border: `1px solid ${t.borderStrong}`, borderRadius: 13, padding: "13px 40px 13px 14px", outline: "none", cursor: "pointer",
                                }}
                              >
                                <option value="">Select a class session…</option>
                                {sessionOptions.map((s) => (
                                  <option key={s._id} value={s._id}>{sessionLabel(s)}</option>
                                ))}
                              </select>
                              <ChevronDown size={16} style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", color: t.textMuted, pointerEvents: "none" }} />
                            </div>
                          )}
                        </div>

                        {/* recording title + description */}
                        <div className="mb-4">
                          <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>
                            Recording title
                          </label>
                          <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g. ICT — Chapter 4 revision"
                            maxLength={150}
                            style={{
                              width: "100%", fontFamily: "inherit", fontSize: 13.5, fontWeight: 600,
                              color: t.text, background: t.surfaceSoft, border: `1px solid ${t.borderStrong}`,
                              borderRadius: 13, padding: "13px 14px", outline: "none",
                            }}
                          />
                        </div>

                        <div className="mb-4">
                          <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>
                            Description <span style={{ fontWeight: 500, color: t.textFaint }}>(optional)</span>
                          </label>
                          <textarea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="What this recording covers…"
                            rows={3}
                            maxLength={1000}
                            style={{
                              width: "100%", fontFamily: "inherit", fontSize: 13.5, fontWeight: 500, resize: "vertical",
                              color: t.text, background: t.surfaceSoft, border: `1px solid ${t.borderStrong}`,
                              borderRadius: 13, padding: "13px 14px", outline: "none",
                            }}
                          />
                        </div>

                        {/* dropzone */}
                        <div
                          className="ur-drop rounded-4 text-center"
                          role="button"
                          tabIndex={0}
                          onClick={() => !uploading && inputRef.current?.click()}
                          onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !uploading) inputRef.current?.click(); }}
                          onDragOver={(e) => { e.preventDefault(); if (!uploading) setDragOver(true); }}
                          onDragLeave={() => setDragOver(false)}
                          onDrop={onDrop}
                          style={{
                            border: `2px dashed ${dragOver ? COLORS.primary : t.borderStrong}`,
                            background: dragOver
                              ? "rgba(255,146,4,0.07)"
                              : `radial-gradient(120% 120% at 50% 0%, rgba(255,146,4,.05), transparent 60%), ${t.surfaceSoft}`,
                            padding: "44px 24px",
                            cursor: uploading ? "not-allowed" : "pointer",
                          }}
                        >
                          <div
                            className="d-grid mx-auto mb-3"
                            style={{ width: 70, height: 70, borderRadius: 20, background: "linear-gradient(135deg, rgba(255,146,4,.18), rgba(255,146,4,.08))", color: COLORS.primary, border: "1px solid rgba(255,146,4,.2)", placeItems: "center" }}
                          >
                            <CloudUpload size={32} />
                          </div>
                          <h5 className="fw-bold mb-1" style={{ color: t.text, fontSize: 15.5 }}>Drag &amp; drop your video here</h5>
                          <p className="mb-0" style={{ color: t.textMuted, fontSize: 12.5 }}>
                            or <span style={{ color: COLORS.primary, fontWeight: 800, textDecoration: "underline" }}>browse files</span> from your computer
                          </p>
                          <div className="d-inline-flex gap-2 mt-3 flex-wrap justify-content-center">
                            {["MP4", "MOV", "WebM", "MKV", "up to 2 GB"].map((x) => (
                              <span key={x} style={{ fontSize: 10.5, fontWeight: 700, color: t.textFaint, background: t.surface, border: `1px solid ${t.border}`, borderRadius: 7, padding: "3px 8px" }}>
                                {x}
                              </span>
                            ))}
                          </div>
                          <input ref={inputRef} type="file" accept="video/*" hidden onChange={(e) => validateAndSet(e.target.files?.[0])} />
                        </div>

                        {error && (
                          <div className="rounded-3 mt-3 d-flex align-items-center gap-2" style={{ background: "rgba(229,38,47,0.10)", color: RED, border: "1px solid rgba(229,38,47,0.25)", padding: "10px 14px", fontSize: 12.5, fontWeight: 600 }}>
                            <XLg size={13} /> {error}
                          </div>
                        )}

                        {/* selected file + progress */}
                        {file && (
                          <div className="d-flex align-items-center gap-3 rounded-4 mt-3" style={{ background: t.surfaceSoft, border: `1px solid ${t.border}`, padding: "15px 16px", animation: "urFade .2s ease" }}>
                            <div className="d-grid flex-shrink-0" style={{ width: 48, height: 48, borderRadius: 13, background: "linear-gradient(135deg,#FF9204,#ffb64d)", color: "#fff", placeItems: "center" }}>
                              <CameraVideo size={22} />
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div className="fw-bold text-truncate" style={{ fontSize: 13.5, color: t.text }}>{file.name}</div>
                              <div style={{ fontSize: 12, color: t.textMuted }}>{bytesToSize(file.size)}</div>
                              {(uploading || progress > 0) && (
                                <>
                                  <div style={{ height: 9, borderRadius: 999, background: darkMode ? "rgba(255,255,255,0.1)" : "rgba(0,24,69,0.08)", overflow: "hidden", marginTop: 11 }}>
                                    <div style={{ height: "100%", width: `${progress}%`, borderRadius: 999, background: "linear-gradient(90deg,#FF9204,#ffb64d)", transition: "width .2s ease" }} />
                                  </div>
                                  <div className="d-flex justify-content-between" style={{ fontSize: 11.5, color: t.textMuted, fontWeight: 700, marginTop: 8 }}>
                                    <span>{uploading ? `Uploading… ${progress}%` : progress === 100 ? "Complete" : `${progress}%`}</span>
                                    <span>{bytesToSize((file.size * progress) / 100)} / {bytesToSize(file.size)}</span>
                                  </div>
                                </>
                              )}
                            </div>
                            {!uploading && (
                              <button
                                title="Remove file"
                                onClick={() => { setFile(null); setProgress(0); setError(""); }}
                                className="d-grid flex-shrink-0"
                                style={{ width: 34, height: 34, borderRadius: 10, border: `1px solid ${t.borderStrong}`, background: t.surface, color: t.text, placeItems: "center", cursor: "pointer" }}
                              >
                                <XLg size={14} />
                              </button>
                            )}
                          </div>
                        )}

                        {/* actions */}
                        <div className="d-flex gap-2 mt-4">
                          <button className="ur-btn" style={{ ...btnBase, ...primaryBtn }} onClick={handleUpload} disabled={!file || uploading || !activeSession || !title.trim()}>
                            <CloudUpload size={16} />
                            {uploading ? "Uploading…" : "Upload recording"}
                          </button>
                          <button className="ur-btn" style={{ ...btnBase, ...ghostBtn }} onClick={backToClasses} disabled={uploading}>
                            Cancel
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* SIDE PANEL */}
                <div className="col-lg-5">
                  <div className="rounded-4 p-4 h-100" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
                    <h5 className="fw-bold mb-1" style={{ fontSize: 15, color: t.text }}>How it works</h5>
                    <div style={{ fontSize: 12, color: t.textMuted, marginBottom: 18 }}>Three quick steps</div>

                    <Step n="1" title="Pick the class" desc="Select which session this recording belongs to, across any teacher's classes." />
                    <Step n="2" title="Add your video" desc="Drag & drop or browse — MP4, MOV, WebM or MKV." />
                    <Step n="3" title="Publish" desc="Students see it instantly under the class." />

                    <div className="d-flex gap-2 rounded-4 mt-2" style={{ background: "rgba(22,163,74,0.12)", border: "1px solid rgba(22,163,74,0.22)", padding: 14 }}>
                      <CheckCircleFill size={16} color={GREEN} style={{ flexShrink: 0, marginTop: 1 }} />
                      <p className="mb-0" style={{ fontSize: 12, color: "#0b7a35", fontWeight: 600, lineHeight: 1.5 }}>
                        Tip: keep videos at 1080p or lower to upload faster. Uploading a new file replaces the old recording for that class.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminUploadRecording;
