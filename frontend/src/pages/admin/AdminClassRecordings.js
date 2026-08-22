import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import API from "../../services/api";
import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import { formatGradeLabel } from "../../utils/classLevels";

import {
  CameraReelsFill,
  CloudArrowUpFill,
  CloudArrowUp,
  CheckCircleFill,
  PlayFill,
  Trash3,
  Image as ImageIcon,
  XLg,
  ClockHistory,
  MortarboardFill,
  ExclamationCircleFill,
  PersonVideo,
  ClipboardDataFill,
} from "react-bootstrap-icons";

// Admin Class Recordings.
//
// Publishing a class recording to YouTube moved from the teacher to the admin.
// This page is the admin's side of that: it lists every recording in the
// system and is the only place a new one is uploaded.
//
// The upload flow itself is deliberately the SAME one the teacher page used
// (POST /api/youtube/upload, same fields, same controller) — nothing about how
// a video reaches YouTube changed, only who is allowed to do it. The one
// addition is the teacher picker: the admin chooses whose recording this is,
// and that teacher is the only person who will then see it on their own
// Class Recordings page.

const COLORS = { primary: "#FF9204", navy: "#001845", white: "#FFFFFF" };
const GREEN = "#16a34a";
const AMBER = "#d97706";
const RED = "#e5262f";

const STATUS_STYLE = {
  READY: { color: GREEN, soft: "rgba(22,163,74,0.12)" },
  PROCESSING: { color: AMBER, soft: "rgba(217,119,6,0.14)" },
  FAILED: { color: RED, soft: "rgba(229,38,47,0.12)" },
};

const thumbnailFor = (r) =>
  r.youtubeThumbnail || `https://i.ytimg.com/vi/${r.youtubeVideoId}/hqdefault.jpg`;

const CSS = `
  @keyframes acFade { from { opacity: 0 } to { opacity: 1 } }
  @keyframes acPop  { from { opacity: 0; transform: translateY(12px) scale(.98) } to { opacity: 1; transform: none } }
  .ac-lift { transition: transform .16s ease, box-shadow .16s ease, border-color .16s ease; }
  .ac-lift:hover { transform: translateY(-2px); }
  .ac-row:hover { border-color: rgba(0,24,69,.16); box-shadow: 0 6px 18px rgba(0,24,69,.06); }
  .ac-btn { transition: transform .16s ease, filter .16s ease; }
  .ac-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.03); }
  .ac-btn:disabled { opacity: .55; cursor: not-allowed; }
  .ac-icon:hover { transform: translateY(-1px); }
  .ac-input:focus { border-color: ${COLORS.primary} !important; box-shadow: 0 0 0 3px rgba(255,146,4,.15) !important; }
`;

const emptyForm = {
  videoFile: null,
  thumbnailFile: null,
  teacherId: "",
  title: "",
  description: "",
  grade: "",
  classType: "",
  classDate: "",
  classTime: "",
};

const YOUTUBE_CONNECTED_KEY = "youtubeConnected";

function AdminClassRecordings() {
  const darkMode = localStorage.getItem("theme") === "dark";
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [recordings, setRecordings] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [success, setSuccess] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [teacherFilter, setTeacherFilter] = useState("All Teachers");

  const [youtubeConnected, setYoutubeConnected] = useState(
    () => localStorage.getItem(YOUTUBE_CONNECTED_KEY) === "true"
  );
  const [showYoutubeAlert, setShowYoutubeAlert] = useState(false);

  // The OAuth callback redirects back here with ?youtube=connected.
  useEffect(() => {
    if (searchParams.get("youtube") !== "connected") return;
    setYoutubeConnected(true);
    localStorage.setItem(YOUTUBE_CONNECTED_KEY, "true");
    setShowYoutubeAlert(true);
    setSearchParams({}, { replace: true });
    const timer = setTimeout(() => setShowYoutubeAlert(false), 5000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // localStorage only records that a connection happened at some point; the
  // backend's token store resets on restart, so the truth is re-checked here.
  useEffect(() => {
    (async () => {
      try {
        const res = await API.get("/youtube/status");
        const connected = !!res.data?.connected;
        setYoutubeConnected(connected);
        if (connected) localStorage.setItem(YOUTUBE_CONNECTED_KEY, "true");
        else localStorage.removeItem(YOUTUBE_CONNECTED_KEY);
      } catch (err) {
        console.log(err);
      }
    })();
  }, []);

  const loadAll = async () => {
    try {
      const [recRes, teachRes] = await Promise.all([
        API.get("/recordings"),
        API.get("/teachers"),
      ]);
      setRecordings(recRes.data?.recordings || []);
      setTeachers(Array.isArray(teachRes.data) ? teachRes.data : teachRes.data?.data || []);
    } catch (err) {
      console.log(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const selectedTeacher = teachers.find((t) => t._id === form.teacherId) || null;

  // The Grade / Batch choices come from the CHOSEN TEACHER's own record, so
  // the admin never types a class level and can never pick one that teacher
  // doesn't actually teach.
  //
  //   teacher.grades     -> O/L, e.g. ["6", "Grade 8", "10"]
  //   teacher.alBatches  -> A/L, e.g. [{ batchYear: "2027", classTypes: [...] }]
  //
  // The stored `grades` array is genuinely inconsistent in this data (the same
  // teacher can have both "8" and "Grade 8"), so formatGradeLabel normalises
  // every entry and the Set collapses the duplicates that creates.
  //
  // Each A/L batch is expanded into one option PER class type, so choosing
  // "2027 A/L Batch — Theory" fills in the grade and the class type together.
  // That matches exactly how existing recordings are stored:
  // grade "2027 A/L Batch" + classType "Theory".
  const classOptions = React.useMemo(() => {
    if (!selectedTeacher) return [];

    const ol = [...new Set((selectedTeacher.grades || []).filter(Boolean).map(formatGradeLabel))]
      .filter(Boolean)
      .map((label) => ({ label, grade: label, classType: "" }));

    const al = (selectedTeacher.alBatches || []).flatMap((b) =>
      (b.classTypes || []).map((ct) => ({
        label: `${b.batchYear} A/L Batch — ${ct}`,
        grade: `${b.batchYear} A/L Batch`,
        classType: ct,
      }))
    );

    return [...ol, ...al];
  }, [selectedTeacher]);

  const openModal = () => {
    setForm(emptyForm);
    setErrors({});
    setSuccess(false);
    setProgress(0);
    setUploading(false);
    setUploadError("");
    setDragOver(false);
    setShowModal(true);
  };

  const closeModal = () => {
    if (uploading) return; // never dismiss mid-upload
    setShowModal(false);
  };

  const validate = () => {
    const next = {};
    if (!form.videoFile) next.videoFile = "Please choose a video file.";
    if (!form.teacherId) next.teacherId = "Please choose the teacher this recording belongs to.";
    if (!form.title.trim()) next.title = "Title is required.";
    // Grade and class type are chosen together from one dropdown, so a single
    // check covers both — there is no way to pick a batch without its type.
    if (!form.grade.trim()) next.grade = "Please choose the class this recording is for.";
    if (!form.classDate) next.classDate = "Please select the class date.";
    if (!form.classTime) next.classTime = "Please select the class time.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleUpload = async () => {
    if (!validate()) return;

    setUploadError("");
    setUploading(true);
    setProgress(0);

    try {
      const fd = new FormData();
      fd.append("video", form.videoFile);
      if (form.thumbnailFile) fd.append("thumbnail", form.thumbnailFile);
      fd.append("title", form.title);
      fd.append("description", form.description);
      // Subject comes from the chosen teacher's own record, exactly as it did
      // when the teacher uploaded for themselves.
      fd.append("subject", selectedTeacher?.subject || "");
      fd.append("grade", form.grade);
      if (form.classType) fd.append("class", form.classType);
      fd.append("teacherId", form.teacherId);
      fd.append("classDate", new Date(`${form.classDate}T${form.classTime}`).toISOString());

      // Through the shared API instance so the admin's JWT is attached — the
      // upload route is admin-only now and rejects an unauthenticated caller.
      const res = await API.post("/youtube/upload", fd, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (e) => {
          if (e.total) setProgress(Math.round((e.loaded * 100) / e.total));
        },
      });

      setUploading(false);
      setSuccess(true);

      if (res.data?.recording) {
        setRecordings((list) => [res.data.recording, ...list]);
      } else {
        await loadAll();
      }
    } catch (err) {
      setUploading(false);
      setProgress(0);
      setUploadError(
        err.response?.data?.message ||
          "Upload failed. Please check your connection and try again."
      );
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Remove this recording from the system?")) return;
    try {
      await API.delete(`/recordings/${id}`);
      setRecordings((list) => list.filter((r) => r._id !== id));
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to remove the recording.");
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
  const iconBtn = { width: 36, height: 36, borderRadius: 11, background: t.surfaceSoft, border: `1px solid ${t.borderStrong}`, color: t.text, display: "grid", placeItems: "center", cursor: "pointer" };
  const inputStyle = { width: "100%", fontSize: 13.5, color: t.text, background: t.surfaceSoft, border: `1px solid ${t.borderStrong}`, borderRadius: 12, padding: "11px 14px", outline: "none", fontFamily: "inherit" };
  const gradePillStyle = { fontSize: 11.5, fontWeight: 700, background: t.surfaceSoft, border: `1px solid ${t.border}`, borderRadius: 999, padding: "3px 9px", color: t.text };

  const teacherNameOf = (r) =>
    teachers.find((x) => x._id === (r.teacherId?._id || r.teacherId))?.name || "Unknown teacher";

  const total = recordings.length;
  const readyCount = recordings.filter((r) => r.uploadStatus === "READY").length;
  const processingCount = recordings.filter((r) => r.uploadStatus === "PROCESSING").length;
  const teachersCovered = new Set(recordings.map((r) => String(r.teacherId?._id || r.teacherId))).size;

  const teacherOptions = ["All Teachers", ...teachers.map((x) => x.name).filter(Boolean)];
  const visible =
    teacherFilter === "All Teachers"
      ? recordings
      : recordings.filter((r) => teacherNameOf(r) === teacherFilter);

  const FieldLabel = ({ children, required, optional }) => (
    <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>
      {children}
      {required && <span style={{ color: RED }}> *</span>}
      {optional && <span style={{ color: t.textFaint, fontWeight: 500 }}> (optional)</span>}
    </label>
  );

  const StatCard = ({ icon, iconBg, iconColor, value, label }) => (
    <div className="col-6 col-lg-3">
      <div className="ac-lift rounded-4 p-3 h-100 d-flex align-items-center gap-3" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
        <div style={{ width: 44, height: 44, borderRadius: 14, background: iconBg, color: iconColor, display: "grid", placeItems: "center" }}>{icon}</div>
        <div>
          <div className="fw-bold" style={{ fontSize: 20, color: t.text, lineHeight: 1 }}>{value}</div>
          <small style={{ color: t.textMuted, fontSize: 12 }}>{label}</small>
        </div>
      </div>
    </div>
  );

  const StatusPill = ({ status }) => {
    const s = STATUS_STYLE[status] || STATUS_STYLE.READY;
    return (
      <span style={{ fontSize: 11, fontWeight: 800, color: s.color, background: s.soft, borderRadius: 999, padding: "3px 10px" }}>
        {status || "READY"}
      </span>
    );
  };

  return (
    <div className="d-flex" style={{ minHeight: "100vh", background: pageBg }}>
      <style>{CSS}</style>
      <AdminSidebar />

      <div className="flex-grow-1" style={{ minWidth: 0 }}>
        <AdminTopNavbar title="Class Recordings" />

        <div className="container-fluid p-4">
          {showYoutubeAlert && (
            <div className="alert alert-success mb-4" role="alert">
              <div className="fw-bold">✅ YouTube account connected successfully.</div>
              <div style={{ fontSize: 13.5 }}>You can now publish class recordings to YouTube.</div>
            </div>
          )}

          <div className="row g-3 mb-4">
            <StatCard icon={<CameraReelsFill size={20} />} iconBg="rgba(255,146,4,0.14)" iconColor={COLORS.primary} value={total} label="Total recordings" />
            <StatCard icon={<CheckCircleFill size={20} />} iconBg="rgba(22,163,74,0.14)" iconColor={GREEN} value={readyCount} label="Ready to watch" />
            <StatCard icon={<ClockHistory size={20} />} iconBg="rgba(217,119,6,0.14)" iconColor={AMBER} value={processingCount} label="Processing" />
            <StatCard icon={<PersonVideo size={20} />} iconBg="rgba(99,102,241,0.14)" iconColor="#6366f1" value={teachersCovered} label="Teachers covered" />
          </div>

          <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
              <div>
                <h5 className="fw-bold mb-1 d-flex align-items-center gap-2" style={{ color: t.text }}>
                  <CameraReelsFill color={COLORS.primary} /> All recordings
                </h5>
                <small style={{ color: t.textMuted }}>
                  Published by you — each teacher sees only their own
                </small>
              </div>

              <div className="d-flex align-items-center gap-2 flex-wrap">
                {/* Opens the watch log: who watched which recording, how many
                    of their views they have used, and who needs re-opening. */}
                <button
                  className="ac-btn d-flex align-items-center gap-2"
                  style={{ ...pill, ...ghostBtn, fontSize: 13, padding: "11px 20px" }}
                  onClick={() => navigate("/admin-recording-records")}
                >
                  <ClipboardDataFill size={16} /> Recording records
                </button>

                {youtubeConnected ? (
                  <button type="button" className="btn d-flex align-items-center gap-2" style={{ background: GREEN, color: "#fff", border: "none", opacity: 0.9, cursor: "not-allowed" }} disabled>
                    <CheckCircleFill size={16} /> YouTube Connected
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-danger d-flex align-items-center gap-2"
                    onClick={async () => {
                      // The connect route is admin-only, so it needs the JWT.
                      // Fetch the consent URL, then send the browser to it.
                      try {
                        const res = await API.get("/youtube/connect");
                        const url = res.data?.url || res.data?.authUrl;
                        if (url) window.location.href = url;
                        else alert("Could not start the YouTube connection.");
                      } catch (err) {
                        alert(err.response?.data?.message || "Could not start the YouTube connection.");
                      }
                    }}
                  >
                    🔗 Connect YouTube
                  </button>
                )}
                <button className="ac-btn d-flex align-items-center gap-2" style={{ ...pill, ...primaryBtn, fontSize: 13, padding: "11px 20px" }} onClick={openModal}>
                  <CloudArrowUpFill size={17} /> Upload new recording
                </button>
              </div>
            </div>

            {!loading && recordings.length > 0 && (
              <div className="d-flex align-items-center gap-2 flex-wrap mb-4">
                <label className="fw-bold mb-0" style={{ fontSize: 12.5, color: t.text }}>Teacher</label>
                <select
                  value={teacherFilter}
                  onChange={(e) => setTeacherFilter(e.target.value)}
                  style={{ ...inputStyle, width: "auto", minWidth: 200, padding: "8px 12px" }}
                >
                  {teacherOptions.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
            )}

            {loading ? (
              <div className="text-center py-5" style={{ color: t.textMuted }}>Loading recordings…</div>
            ) : visible.length === 0 ? (
              <div className="text-center py-5">
                <CameraReelsFill size={34} color={t.textFaint} />
                <div className="fw-bold mt-3" style={{ color: t.text }}>No recordings yet</div>
                <small style={{ color: t.textMuted }}>Upload a class recording to publish it for its teacher.</small>
              </div>
            ) : (
              visible.map((r) => (
                <div key={r._id} className="ac-row d-flex align-items-center gap-3 rounded-4 p-3 mb-3" style={{ border: `1px solid ${t.border}`, background: t.surfaceSoft }}>
                  <img
                    src={thumbnailFor(r)}
                    alt=""
                    style={{ width: 132, height: 74, objectFit: "cover", borderRadius: 12, flexShrink: 0, background: "#000" }}
                  />
                  <div className="flex-grow-1" style={{ minWidth: 0 }}>
                    <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
                      <span className="fw-bold text-truncate" style={{ color: t.text, fontSize: 14.5 }}>{r.title}</span>
                      <StatusPill status={r.uploadStatus} />
                    </div>
                    <div className="d-flex align-items-center gap-2 flex-wrap" style={{ fontSize: 12, color: t.textMuted }}>
                      <span style={gradePillStyle}>{teacherNameOf(r)}</span>
                      <span style={gradePillStyle}>{r.subject}</span>
                      <span style={gradePillStyle}>{r.grade}{r.classType ? ` · ${r.classType}` : ""}</span>
                      {r.classDate && <span>{new Date(r.classDate).toLocaleDateString()}</span>}
                    </div>
                  </div>
                  <div className="d-flex align-items-center gap-2 flex-shrink-0">
                    <button
                      title="Watch on YouTube"
                      className="ac-icon"
                      style={iconBtn}
                      onClick={() => window.open(`https://www.youtube.com/watch?v=${r.youtubeVideoId}`, "_blank", "noopener,noreferrer")}
                    >
                      <PlayFill size={16} />
                    </button>
                    <button
                      title="Remove"
                      className="ac-icon"
                      style={{ ...iconBtn, color: RED, borderColor: "rgba(229,38,47,0.3)" }}
                      onClick={() => handleDelete(r._id)}
                    >
                      <Trash3 size={15} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ================= UPLOAD MODAL ================= */}
      {showModal && (
        <div
          onMouseDown={(e) => { if (e.target === e.currentTarget) closeModal(); }}
          style={{ position: "fixed", inset: 0, zIndex: 1050, background: "rgba(3,10,28,0.5)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, animation: "acFade .2s ease" }}
        >
          <div className="rounded-4" style={{ width: "min(760px, 96vw)", maxHeight: "92vh", overflowY: "auto", background: t.surface, border: `1px solid ${t.border}`, animation: "acPop .22s ease" }}>
            <div className="d-flex justify-content-between align-items-center p-4 pb-3" style={{ borderBottom: `1px solid ${t.border}` }}>
              <h5 className="fw-bold mb-0 d-flex align-items-center gap-2" style={{ color: t.text }}>
                <CloudArrowUpFill color={COLORS.primary} /> Upload class recording
              </h5>
              <button className="ac-icon" style={iconBtn} onClick={closeModal} disabled={uploading}>
                <XLg size={14} />
              </button>
            </div>

            <div className="p-4">
              {success ? (
                <div className="text-center py-4">
                  <CheckCircleFill size={44} color={GREEN} />
                  <div className="fw-bold mt-3" style={{ color: t.text, fontSize: 16 }}>Recording published</div>
                  <small style={{ color: t.textMuted }}>
                    {selectedTeacher?.name || "The teacher"} can now see it on their Class Recordings page.
                  </small>
                  <div className="mt-4">
                    <button className="ac-btn" style={{ ...pill, ...primaryBtn, fontSize: 13.5, padding: "10px 22px" }} onClick={() => setShowModal(false)}>
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {uploadError && (
                    <div className="d-flex align-items-start gap-2 rounded-3 p-3 mb-3" style={{ background: "rgba(229,38,47,0.08)", border: "1px solid rgba(229,38,47,0.25)" }}>
                      <ExclamationCircleFill color={RED} size={16} className="flex-shrink-0 mt-1" />
                      <small style={{ color: RED, fontWeight: 600 }}>{uploadError}</small>
                    </div>
                  )}

                  {/* ---- teacher ---- */}
                  <div className="mb-3">
                    <FieldLabel required>Teacher</FieldLabel>
                    <select
                      className="ac-input"
                      style={inputStyle}
                      value={form.teacherId}
                      onChange={(e) => {
                        // Clear the class selection too: the options below
                        // belong to the previous teacher and would otherwise
                        // leave a grade that teacher doesn't teach.
                        setForm((p) => ({
                          ...p,
                          teacherId: e.target.value,
                          grade: "",
                          classType: "",
                        }));
                        setErrors((p) => ({ ...p, teacherId: undefined, grade: undefined }));
                      }}
                      disabled={uploading}
                    >
                      <option value="">Choose the teacher this recording belongs to…</option>
                      {teachers.map((x) => (
                        <option key={x._id} value={x._id}>
                          {x.name}{x.subject ? ` — ${x.subject}` : ""}
                        </option>
                      ))}
                    </select>
                    {errors.teacherId && <small style={{ color: RED }}>{errors.teacherId}</small>}
                    {selectedTeacher && (
                      <small className="d-block mt-2" style={{ color: t.textMuted }}>
                        Subject <strong>{selectedTeacher.subject || "—"}</strong> will be recorded with this video.
                      </small>
                    )}
                  </div>

                  {/* ---- video ---- */}
                  <div className="mb-3">
                    <FieldLabel required>Video file</FieldLabel>
                    <label
                      className="d-block rounded-4 text-center p-4"
                      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOver(false);
                        const f = e.dataTransfer.files?.[0];
                        if (f) {
                          setForm((p) => ({ ...p, videoFile: f }));
                          setErrors((p) => ({ ...p, videoFile: undefined }));
                        }
                      }}
                      style={{ cursor: uploading ? "not-allowed" : "pointer", border: `2px dashed ${dragOver ? COLORS.primary : t.borderStrong}`, background: dragOver ? "rgba(255,146,4,0.06)" : t.surfaceSoft }}
                    >
                      <input
                        type="file"
                        accept="video/*"
                        hidden
                        disabled={uploading}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            setForm((p) => ({ ...p, videoFile: f }));
                            setErrors((p) => ({ ...p, videoFile: undefined }));
                          }
                        }}
                      />
                      <CloudArrowUp size={30} color={COLORS.primary} />
                      {form.videoFile ? (
                        <div className="fw-bold mt-2" style={{ color: t.text, fontSize: 13.5 }}>
                          {form.videoFile.name}
                          <div style={{ fontSize: 12, color: t.textMuted, fontWeight: 500 }}>
                            {(form.videoFile.size / (1024 * 1024)).toFixed(2)} MB · click to change
                          </div>
                        </div>
                      ) : (
                        <div className="mt-2" style={{ color: t.textMuted, fontSize: 13 }}>
                          Drag a video here, or click to choose one
                        </div>
                      )}
                    </label>
                    {errors.videoFile && <small style={{ color: RED }}>{errors.videoFile}</small>}
                  </div>

                  {/* ---- thumbnail ---- */}
                  <div className="mb-3">
                    <FieldLabel optional>Custom thumbnail</FieldLabel>
                    <label className="d-flex align-items-center gap-2 rounded-3 p-3" style={{ cursor: "pointer", border: `1px solid ${t.borderStrong}`, background: t.surfaceSoft }}>
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        disabled={uploading}
                        onChange={(e) => setForm((p) => ({ ...p, thumbnailFile: e.target.files?.[0] || null }))}
                      />
                      <ImageIcon size={16} color={t.textMuted} />
                      <small style={{ color: t.text }}>
                        {form.thumbnailFile ? form.thumbnailFile.name : "Choose an image (optional)"}
                      </small>
                    </label>
                  </div>

                  {/* ---- title / description ---- */}
                  <div className="mb-3">
                    <FieldLabel required>Title</FieldLabel>
                    <input
                      className="ac-input"
                      style={inputStyle}
                      value={form.title}
                      disabled={uploading}
                      onChange={(e) => {
                        setForm((p) => ({ ...p, title: e.target.value }));
                        setErrors((p) => ({ ...p, title: undefined }));
                      }}
                    />
                    {errors.title && <small style={{ color: RED }}>{errors.title}</small>}
                  </div>

                  <div className="mb-3">
                    <FieldLabel optional>Description</FieldLabel>
                    <textarea
                      className="ac-input"
                      rows={3}
                      style={{ ...inputStyle, resize: "vertical" }}
                      value={form.description}
                      disabled={uploading}
                      onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    />
                  </div>

                  {/* ---- grade / batch (auto-filled from the teacher) ---- */}
                  <div className="mb-3">
                    <FieldLabel required>Grade / Batch</FieldLabel>
                    <select
                      className="ac-input"
                      style={inputStyle}
                      // The index is the value because each option carries TWO
                      // fields (grade + class type); selecting one sets both.
                      value={
                        form.grade
                          ? String(
                              classOptions.findIndex(
                                (o) => o.grade === form.grade && o.classType === form.classType
                              )
                            )
                          : ""
                      }
                      disabled={uploading || !selectedTeacher}
                      onChange={(e) => {
                        const picked = classOptions[Number(e.target.value)];
                        setForm((p) => ({
                          ...p,
                          grade: picked ? picked.grade : "",
                          classType: picked ? picked.classType : "",
                        }));
                        setErrors((p) => ({ ...p, grade: undefined, classType: undefined }));
                      }}
                    >
                      <option value="">
                        {!selectedTeacher
                          ? "Choose a teacher first…"
                          : classOptions.length === 0
                          ? "This teacher has no classes assigned"
                          : "Select the class this recording is for…"}
                      </option>
                      {classOptions.map((o, i) => (
                        <option key={`${o.grade}|${o.classType}`} value={i}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    {errors.grade && <small style={{ color: RED }}>{errors.grade}</small>}
                    {selectedTeacher && classOptions.length === 0 && (
                      <small className="d-block mt-2" style={{ color: AMBER }}>
                        Assign grades or an A/L batch to {selectedTeacher.name} in Manage Teachers
                        first — a recording has to belong to one of their classes.
                      </small>
                    )}
                    {form.classType && (
                      <small className="d-block mt-2" style={{ color: t.textMuted }}>
                        Class type <strong>{form.classType}</strong> will be recorded with this video.
                      </small>
                    )}
                  </div>

                  {/* ---- date / time ---- */}
                  <div className="row g-3 mb-4">
                    <div className="col-md-6">
                      <FieldLabel required>Class date</FieldLabel>
                      <input
                        type="date"
                        className="ac-input"
                        style={inputStyle}
                        value={form.classDate}
                        disabled={uploading}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, classDate: e.target.value }));
                          setErrors((p) => ({ ...p, classDate: undefined }));
                        }}
                      />
                      {errors.classDate && <small style={{ color: RED }}>{errors.classDate}</small>}
                    </div>
                    <div className="col-md-6">
                      <FieldLabel required>Class time</FieldLabel>
                      <input
                        type="time"
                        className="ac-input"
                        style={inputStyle}
                        value={form.classTime}
                        disabled={uploading}
                        onChange={(e) => {
                          setForm((p) => ({ ...p, classTime: e.target.value }));
                          setErrors((p) => ({ ...p, classTime: undefined }));
                        }}
                      />
                      {errors.classTime && <small style={{ color: RED }}>{errors.classTime}</small>}
                    </div>
                  </div>

                  {uploading && (
                    <div className="mb-3">
                      <div className="d-flex justify-content-between mb-1" style={{ fontSize: 12, color: t.textMuted }}>
                        <span>Uploading to YouTube…</span>
                        <span>{progress}%</span>
                      </div>
                      <div style={{ height: 8, borderRadius: 999, background: t.surfaceSoft, overflow: "hidden" }}>
                        <div style={{ width: `${progress}%`, height: "100%", background: COLORS.primary, transition: "width .2s ease" }} />
                      </div>
                    </div>
                  )}

                  <div className="d-flex justify-content-end gap-2">
                    <button className="ac-btn" style={{ ...pill, ...ghostBtn, fontSize: 13.5, padding: "10px 20px" }} onClick={closeModal} disabled={uploading}>
                      Cancel
                    </button>
                    <button className="ac-btn d-flex align-items-center gap-2" style={{ ...pill, ...primaryBtn, fontSize: 14, padding: "11px 24px" }} onClick={handleUpload} disabled={uploading}>
                      <CloudArrowUpFill size={16} />
                      {uploading ? "Uploading…" : "Upload recording"}
                    </button>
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

export default AdminClassRecordings;
