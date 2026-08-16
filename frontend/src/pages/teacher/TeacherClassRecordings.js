import React, { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";
import GradeFilterSelect from "../../components/GradeFilterSelect";
import { isALBatch } from "../../utils/classLevels";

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
  FileEarmarkPlayFill,
  Calendar3,
  Clock,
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

const emptyForm = {
  videoFile: null,
  thumbnailFile: null,
  title: "",
  description: "",
  grade: "",
  classType: "",
  classDate: "",
  classTime: "",
};

// For now this is the only place YouTube connection state lives — a local/
// session-only stand-in (see backend/utils/youtubeTokenStore.js, which is
// the same in-memory-only design on the server side). Swapping this for a
// value loaded from MongoDB (e.g. a teacher's saved googleYoutubeConnected
// flag) later only means changing how `youtubeConnected` gets its initial
// value below — the rest of the UI already just reads that one boolean.
const YOUTUBE_CONNECTED_KEY = "youtubeConnected";

function TeacherClassRecordings() {
  const teacherEmail = localStorage.getItem("email");
  const darkMode = localStorage.getItem("theme") === "dark";
  const videoInputRef = useRef(null);
  const [searchParams, setSearchParams] = useSearchParams();

  const [teacherSubject, setTeacherSubject] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [recordings, setRecordings] = useState([]);
  const [loadingRecordings, setLoadingRecordings] = useState(true);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [success, setSuccess] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [classFilter, setClassFilter] = useState("All Classes");

  const [youtubeConnected, setYoutubeConnected] = useState(
    () => localStorage.getItem(YOUTUBE_CONNECTED_KEY) === "true"
  );
  const [showYoutubeAlert, setShowYoutubeAlert] = useState(false);

  useEffect(() => {
    if (searchParams.get("youtube") !== "connected") return;

    setYoutubeConnected(true);
    localStorage.setItem(YOUTUBE_CONNECTED_KEY, "true");
    setShowYoutubeAlert(true);

    // Strip the query param so refreshing the page doesn't re-show the alert.
    setSearchParams({}, { replace: true });

    const timer = setTimeout(() => setShowYoutubeAlert(false), 5000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // localStorage only records that a connection happened at some point —
    // it doesn't know the backend's in-memory token store resets on every
    // restart. Confirm against the backend on every load so a stale
    // "connected" flag doesn't keep showing a green button after the
    // server has actually forgotten the connection.
    const checkYoutubeStatus = async () => {
      try {
        const res = await axios.get("http://localhost:5000/api/youtube/status");
        const connected = !!res.data?.connected;
        setYoutubeConnected(connected);
        if (connected) {
          localStorage.setItem(YOUTUBE_CONNECTED_KEY, "true");
        } else {
          localStorage.removeItem(YOUTUBE_CONNECTED_KEY);
        }
      } catch (err) {
        console.log(err);
      }
    };
    checkYoutubeStatus();
  }, []);

  useEffect(() => {
    const loadTeacherSubject = async () => {
      try {
        const res = await axios.get(`http://localhost:5000/api/teachers/email/${teacherEmail}`);
        setTeacherSubject(res.data?.subject || "");
        setTeacherId(res.data?._id || "");
      } catch (err) {
        console.log(err);
      }
    };
    if (teacherEmail) loadTeacherSubject();
  }, [teacherEmail]);

  const loadRecordings = async () => {
    try {
      const res = await axios.get("http://localhost:5000/api/recordings");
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
    if (uploading) return; // don't allow dismissing mid-upload
    setShowModal(false);
  };

  const validate = () => {
    const next = {};
    if (!form.videoFile) next.videoFile = "Please choose a video file.";
    if (!form.title.trim()) next.title = "Title is required.";
    if (!teacherSubject) next.subject = "No subject found on your profile.";
    if (!form.grade) next.grade = "Please select a grade.";
    if (isALBatch(form.grade) && !form.classType) next.classType = "Please select a class.";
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
      const formData = new FormData();
      formData.append("video", form.videoFile);
      if (form.thumbnailFile) formData.append("thumbnail", form.thumbnailFile);
      formData.append("title", form.title);
      formData.append("description", form.description);
      formData.append("subject", teacherSubject);
      formData.append("grade", form.grade);
      if (form.classType) formData.append("class", form.classType);
      formData.append("teacherId", teacherId);
      formData.append("classDate", new Date(`${form.classDate}T${form.classTime}`).toISOString());

      const res = await axios.post(
        "http://localhost:5000/api/youtube/upload",
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
          onUploadProgress: (progressEvent) => {
            const percent = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total
            );
            setProgress(percent);
          },
        }
      );

      setUploading(false);
      setSuccess(true);

      // Prefer the real saved document the backend just created; only fall
      // back to a locally-built row if, for some reason, persistence failed
      // server-side (the upload itself still succeeded either way).
      if (res.data?.recording) {
        setRecordings((list) => [res.data.recording, ...list]);
      } else {
        setRecordings((list) => [
          {
            _id: `local-${Date.now()}`,
            title: form.title,
            subject: teacherSubject,
            grade: form.grade,
            classType: form.classType || null,
            classDate: new Date(`${form.classDate}T${form.classTime}`).toISOString(),
            uploadStatus: "READY",
            uploadedAt: new Date().toISOString(),
            youtubeVideoId: res.data?.videoId,
            youtubeVideoUrl: res.data?.videoUrl,
          },
          ...list,
        ]);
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
    if (!window.confirm("Remove this recording from the list?")) return;
    try {
      await axios.delete(`http://localhost:5000/api/recordings/${id}`);
      setRecordings((list) => list.filter((r) => r._id !== id));
    } catch (err) {
      console.log(err);
      alert("Failed to remove this recording. Please try again.");
    }
  };

  const pickVideo = (f) => {
    if (!f) return;
    setForm((prev) => ({ ...prev, videoFile: f }));
    setErrors((prev) => ({ ...prev, videoFile: undefined }));
  };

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

  const primaryBtn = { background: COLORS.primary, color: "#fff", border: "none", boxShadow: "0 10px 22px rgba(255,146,4,0.3)" };
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.borderStrong}` };
  const pill = { display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 800, borderRadius: 999, fontFamily: "inherit", cursor: "pointer" };
  const iconBtn = { width: 36, height: 36, borderRadius: 11, background: t.surfaceSoft, border: `1px solid ${t.borderStrong}`, color: t.text, display: "grid", placeItems: "center", cursor: "pointer" };
  const inputStyle = { width: "100%", fontSize: 13.5, color: t.text, background: t.surfaceSoft, border: `1px solid ${t.borderStrong}`, borderRadius: 12, padding: "11px 14px", outline: "none", fontFamily: "inherit" };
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

  const FieldLabel = ({ children, required, optional }) => (
    <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>
      {children}
      {required && <span style={{ color: RED }}> *</span>}
      {optional && <span style={{ color: t.textFaint, fontWeight: 500 }}> (optional)</span>}
    </label>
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
          {showYoutubeAlert && (
            <div className="alert alert-success mb-4" role="alert">
              <div className="fw-bold">✅ YouTube account connected successfully.</div>
              <div style={{ fontSize: 13.5 }}>You can now upload recordings directly to YouTube.</div>
            </div>
          )}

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
                <small style={{ color: t.textMuted }}>Manage recordings for your classes</small>
              </div>
              <div className="d-flex align-items-center gap-2 flex-wrap">
                {youtubeConnected ? (
                  <button
                    type="button"
                    className="btn d-flex align-items-center gap-2"
                    style={{ background: GREEN, color: "#fff", border: "none", opacity: 0.9, cursor: "not-allowed" }}
                    disabled
                  >
                    <CheckCircleFill size={16} /> YouTube Connected
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-danger d-flex align-items-center gap-2"
                    onClick={() => { window.location.href = "http://localhost:5000/api/youtube/connect"; }}
                  >
                    🔗 Connect YouTube
                  </button>
                )}
                <button className="rc-btn d-flex align-items-center gap-2" style={{ ...pill, ...primaryBtn, fontSize: 13, padding: "11px 20px" }} onClick={openModal}>
                  <CloudArrowUpFill size={17} /> Upload new recording
                </button>
              </div>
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
                    <button title="Remove" className="rc-icon" style={{ ...iconBtn, color: RED, borderColor: "rgba(229,38,47,0.3)" }} onClick={() => handleDelete(r._id)}>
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
          style={{ position: "fixed", inset: 0, zIndex: 1050, background: "rgba(3,10,28,0.5)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, animation: "rcFade .2s ease" }}
        >
          <div className="rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}`, width: "100%", maxWidth: 680, maxHeight: "92vh", overflowY: "auto", boxShadow: "0 24px 60px rgba(0,24,69,0.3)", animation: "rcPop .22s cubic-bezier(.2,.8,.2,1)" }}>
            {/* header */}
            <div className="d-flex justify-content-between align-items-center px-4 py-3" style={{ borderBottom: `1px solid ${t.border}` }}>
              <div className="d-flex align-items-center gap-2">
                <div className="d-grid" style={{ width: 34, height: 34, borderRadius: 10, background: "rgba(255,146,4,0.14)", color: COLORS.primary, placeItems: "center" }}>
                  <CloudArrowUp size={18} />
                </div>
                <h5 className="fw-bold mb-0" style={{ color: t.text, fontSize: 16 }}>Upload new recording</h5>
              </div>
              <button onClick={closeModal} disabled={uploading} className="rc-icon" style={{ ...iconBtn, opacity: uploading ? 0.5 : 1 }}>
                <XLg size={14} />
              </button>
            </div>

            <div className="p-4">
              {success ? (
                <div className="alert alert-success text-center py-4 mb-0" role="alert" style={{ animation: "rcPop .25s ease" }}>
                  <div className="d-flex align-items-center justify-content-center rounded-circle mx-auto mb-3" style={{ width: 72, height: 72, background: "rgba(22,163,74,0.14)", color: GREEN }}>
                    <CheckCircleFill size={38} />
                  </div>
                  <h5 className="fw-bold mb-1" style={{ color: t.text }}>Recording uploaded successfully!</h5>
                  <p className="mb-0" style={{ color: t.textMuted, fontSize: 13.5 }}>
                    It now appears in your recordings list.
                  </p>
                </div>
              ) : (
                <>
                  {/* video dropzone */}
                  <FieldLabel required>Video file</FieldLabel>
                  <div
                    className="rc-drop rounded-4 text-center"
                    role="button"
                    tabIndex={0}
                    onClick={() => !uploading && videoInputRef.current?.click()}
                    onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !uploading) videoInputRef.current?.click(); }}
                    onDragOver={(e) => { e.preventDefault(); if (!uploading) setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => { e.preventDefault(); setDragOver(false); if (!uploading) pickVideo(e.dataTransfer.files?.[0]); }}
                    style={{
                      border: `2px dashed ${errors.videoFile ? RED : dragOver ? COLORS.primary : t.borderStrong}`,
                      background: dragOver ? "rgba(255,146,4,0.06)" : t.surfaceSoft,
                      padding: "26px 20px", cursor: uploading ? "not-allowed" : "pointer",
                    }}
                  >
                    <div className="d-grid mx-auto mb-2" style={{ width: 52, height: 52, borderRadius: 15, background: "linear-gradient(135deg, rgba(255,146,4,.18), rgba(255,146,4,.06))", color: COLORS.primary, border: "1px solid rgba(255,146,4,.2)", placeItems: "center" }}>
                      <CloudArrowUp size={24} />
                    </div>
                    {form.videoFile ? (
                      <div style={{ fontSize: 13, fontWeight: 700, color: t.text }}>
                        {form.videoFile.name}
                        <div style={{ fontSize: 12, color: t.textMuted, fontWeight: 500 }}>{(form.videoFile.size / (1024 * 1024)).toFixed(2)} MB · click to change</div>
                      </div>
                    ) : (
                      <>
                        <div style={{ fontSize: 14, fontWeight: 800, color: t.text }}>Drag &amp; drop or <span style={{ color: COLORS.primary, textDecoration: "underline" }}>browse</span></div>
                        <div style={{ fontSize: 11.5, color: t.textFaint, marginTop: 4 }}>MP4, MOV, WebM or MKV</div>
                      </>
                    )}
                    <input ref={videoInputRef} type="file" accept="video/*" hidden disabled={uploading} onChange={(e) => pickVideo(e.target.files?.[0] || null)} />
                  </div>
                  {errors.videoFile && <div style={{ color: RED, fontSize: 12, fontWeight: 600, marginTop: 6 }}>{errors.videoFile}</div>}

                  {/* title */}
                  <div className="mt-3">
                    <FieldLabel required>Title</FieldLabel>
                    <input
                      className="rc-input"
                      style={{ ...inputStyle, borderColor: errors.title ? RED : t.borderStrong }}
                      value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder="e.g. Functions — Introduction"
                      disabled={uploading}
                    />
                    {errors.title && <div style={{ color: RED, fontSize: 12, fontWeight: 600, marginTop: 6 }}>{errors.title}</div>}
                  </div>

                  {/* description */}
                  <div className="mt-3">
                    <FieldLabel optional>Description</FieldLabel>
                    <textarea
                      className="rc-input"
                      rows="3"
                      style={{ ...inputStyle, resize: "vertical" }}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      placeholder="Add a short description about this class..."
                      disabled={uploading}
                    />
                  </div>

                  {/* subject + grade */}
                  <div className="row g-3 mt-0">
                    <div className="col-md-4">
                      <FieldLabel required>Subject</FieldLabel>
                      <input className="rc-input" style={{ ...inputStyle, opacity: 0.65, cursor: "not-allowed", borderColor: errors.subject ? RED : t.borderStrong }} value={teacherSubject} disabled />
                      {errors.subject && <div style={{ color: RED, fontSize: 12, fontWeight: 600, marginTop: 6 }}>{errors.subject}</div>}
                    </div>
                    <div className="col-md-8">
                      <FieldLabel required>Grade / Class</FieldLabel>
                      <GradeFilterSelect
                        value={form.grade}
                        onChange={(grade) => setForm({ ...form, grade, classType: "" })}
                        classType={form.classType}
                        onClassTypeChange={(classType) => setForm({ ...form, classType })}
                        format="label"
                        placeholder="Select grade"
                        className="form-select mb-2"
                        style={{ borderColor: errors.grade || errors.classType ? RED : undefined }}
                      />
                      {(errors.grade || errors.classType) && (
                        <div style={{ color: RED, fontSize: 12, fontWeight: 600 }}>{errors.grade || errors.classType}</div>
                      )}
                    </div>
                  </div>

                  {/* class date + time */}
                  <div className="row g-3 mt-0">
                    <div className="col-md-6">
                      <FieldLabel required><Calendar3 className="me-1" size={13} /> Class Date</FieldLabel>
                      <input
                        type="date"
                        className="rc-input"
                        style={{ ...inputStyle, borderColor: errors.classDate ? RED : t.borderStrong }}
                        value={form.classDate}
                        onChange={(e) => setForm({ ...form, classDate: e.target.value })}
                        disabled={uploading}
                      />
                      {errors.classDate && <div style={{ color: RED, fontSize: 12, fontWeight: 600, marginTop: 6 }}>{errors.classDate}</div>}
                    </div>
                    <div className="col-md-6">
                      <FieldLabel required><Clock className="me-1" size={13} /> Class Time</FieldLabel>
                      <input
                        type="time"
                        className="rc-input"
                        style={{ ...inputStyle, borderColor: errors.classTime ? RED : t.borderStrong }}
                        value={form.classTime}
                        onChange={(e) => setForm({ ...form, classTime: e.target.value })}
                        disabled={uploading}
                      />
                      {errors.classTime && <div style={{ color: RED, fontSize: 12, fontWeight: 600, marginTop: 6 }}>{errors.classTime}</div>}
                    </div>
                  </div>

                  {/* thumbnail */}
                  <div className="mt-3">
                    <FieldLabel optional><ImageIcon className="me-1" size={14} /> Thumbnail</FieldLabel>
                    <input
                      type="file"
                      accept="image/*"
                      className="rc-input"
                      style={{ ...inputStyle, padding: "9px 14px" }}
                      onChange={(e) => setForm({ ...form, thumbnailFile: e.target.files[0] || null })}
                      disabled={uploading}
                    />
                    {form.thumbnailFile && <small style={{ color: t.textMuted, fontSize: 12 }}>{form.thumbnailFile.name}</small>}
                  </div>

                  {/* progress */}
                  {uploading && (
                    <div className="mt-4">
                      <div className="alert alert-info d-flex align-items-center gap-2 py-2 mb-2" role="alert">
                        <ClockHistory size={14} className="rc-spin" />
                        <span style={{ fontSize: 13 }}>Uploading…</span>
                      </div>
                      <div className="progress" style={{ height: 10 }}>
                        <div
                          className="progress-bar progress-bar-striped progress-bar-animated"
                          role="progressbar"
                          style={{ width: `${progress}%`, background: COLORS.primary }}
                          aria-valuenow={progress}
                          aria-valuemin="0"
                          aria-valuemax="100"
                        />
                      </div>
                      <div className="text-end mt-1" style={{ fontSize: 12, color: t.textMuted, fontWeight: 700 }}>{progress}%</div>
                    </div>
                  )}

                  {/* failure */}
                  {uploadError && !uploading && (
                    <div className="alert alert-danger d-flex align-items-center gap-2 mt-4 mb-0" role="alert">
                      <ExclamationCircleFill size={16} />
                      <span style={{ fontSize: 13 }}>{uploadError}</span>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* footer */}
            <div className="d-flex justify-content-end gap-2 px-4 py-3" style={{ borderTop: `1px solid ${t.border}` }}>
              {success ? (
                <button className="rc-btn" style={{ ...pill, ...primaryBtn, fontSize: 14, padding: "11px 24px" }} onClick={closeModal}>Close</button>
              ) : (
                <>
                  <button className="rc-btn" style={{ ...pill, ...ghostBtn, fontSize: 14, padding: "11px 22px" }} onClick={closeModal} disabled={uploading}>Cancel</button>
                  <button className="rc-btn d-flex align-items-center gap-2" style={{ ...pill, ...primaryBtn, fontSize: 14, padding: "11px 24px" }} onClick={handleUpload} disabled={uploading}>
                    <CloudArrowUpFill size={16} />
                    {uploading ? "Uploading…" : "Upload recording"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TeacherClassRecordings;