import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";
import API, { API_ORIGIN, openProtectedFile } from "../../services/api";

import {
  ArrowLeft,
  CloudUpload,
  FileEarmarkPdfFill,
  MortarboardFill,
  CheckCircleFill,
  XLg,
  PencilFill,
  TrashFill,
  Download,
  PrinterFill,
  PeopleFill,
  ArrowLeftRight,
  InfoCircleFill,
  Funnel,
} from "react-bootstrap-icons";

const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  navy2: "#0a2a63",
  white: "#FFFFFF",
};
const GREEN = "#16a34a";
const RED = "#e5262f";

const MAX_BYTES = 25 * 1024 * 1024; // 25MB, matching backend/middleware/materialUpload.js

// Optional cover image limits — also mirrored in backend/middleware/materialUpload.js
const MAX_COVER_BYTES = 5 * 1024 * 1024; // 5MB
const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];

function bytesToSize(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i ? 1 : 0)} ${units[i]}`;
}

// Gradient avatars for the student-submissions table — deterministic from
// the student's name so the same student always keeps the same colour.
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

const CSS = `
  .tsm-mcard { transition: transform .15s ease, box-shadow .15s ease, border-color .15s ease; }
  .tsm-mcard:hover { transform: translateY(-3px); box-shadow: 0 14px 30px rgba(0,24,69,.10); }
  .tsm-row { transition: background .15s ease; }
  .tsm-btn { transition: transform .15s ease, filter .15s ease; }
  .tsm-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.03); }
`;

function TeacherStudyMaterials() {
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef(null);

  // Arrives from the "Materials" button on a course card in TeacherClasses.js
  // — that flow is unchanged. Arriving directly from the sidebar's new
  // "Study Materials" item carries no state, so this page now also
  // self-loads the teacher's own courses and lets them pick one (same
  // course-picker pattern used by AdminCreateQuiz.js/AdminUploadRecording.js,
  // scoped here to GET /courses/teacher/:teacherId so a teacher only ever
  // sees — and can only ever manage materials for — their own classes).
  const preselectedCourse = location.state?.course || null;

  const darkMode = localStorage.getItem("theme") === "dark";

  const [courses, setCourses] = useState([]);
  const [loadingCourses, setLoadingCourses] = useState(!preselectedCourse);
  const [course, setCourse] = useState(preselectedCourse);

  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);

  const [lessonTitle, setLessonTitle] = useState("");
  const [description, setDescription] = useState("");
  const [hasPrintedVersion, setHasPrintedVersion] = useState(false);
  const [file, setFile] = useState(null);
  const [coverImage, setCoverImage] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Editing an already-uploaded lesson reuses the same form fields above,
  // just pre-filled and saved via PUT instead of POST — no second form.
  const [editingId, setEditingId] = useState(null);

  // Student handwritten submissions for the selected class only.
  const [submissions, setSubmissions] = useState([]);

  // Which material card is currently selected. null = no filter, so the
  // Student Submissions table below shows every submission for this class.
  // Selecting a card narrows that table to that one material's submissions,
  // which is what ties the two sections together.
  const [selectedMaterialId, setSelectedMaterialId] = useState(null);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);

  const backToClasses = () => navigate("/teacher-classes");
  const gradeText = course?.classType ? `${course.grade} – ${course.classType}` : course?.grade;

  useEffect(() => {
    if (preselectedCourse) return;
    (async () => {
      setLoadingCourses(true);
      try {
        const email = localStorage.getItem("email");
        const teacherRes = await API.get(`/teachers/email/${email}`);
        const coursesRes = await API.get(`/courses/teacher/${teacherRes.data._id}`);
        setCourses(coursesRes.data || []);
      } catch (err) {
        console.log(err);
        setCourses([]);
      } finally {
        setLoadingCourses(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (course?._id) {
      loadMaterials();
      loadSubmissions();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course?._id]);

  // Submissions belonging to one material. studyMaterialId is what links a
  // student's answer PDF to its parent material; it can arrive either as a
  // raw id or populated, so both shapes are handled.
  const submissionsFor = (materialId) =>
    submissions.filter((s) => String(s.studyMaterialId?._id || s.studyMaterialId || "") === String(materialId));

  // What the Student Submissions table actually renders: everything for this
  // class by default, narrowed to one material once a card is selected.
  const visibleSubmissions = selectedMaterialId ? submissionsFor(selectedMaterialId) : submissions;

  const selectedMaterial = materials.find((m) => m._id === selectedMaterialId) || null;

  const loadMaterials = async () => {
    setLoading(true);
    try {
      const res = await API.get(`/study-materials/course/${course._id}`);
      setMaterials(res.data?.data || []);
      // Any previous selection belongs to the class we just left, so clear
      // it — otherwise the submissions table would stay filtered by a
      // material that is no longer in this list.
      setSelectedMaterialId(null);
    } catch (err) {
      console.log(err);
    } finally {
      setLoading(false);
    }
  };

  // /student-submissions/:id/download requires a real Bearer token
  // (requireAuth) — a plain <a href> can't attach that header, so the
  // file is fetched through the shared, JWT-attaching API instance and
  // handed to the browser as a Blob instead.
  const downloadSubmission = async (submission) => {
    try {
      await openProtectedFile(API, `/student-submissions/${submission._id}/download`, {
        download: true,
        fileName: submission.fileName || "submission.pdf",
      });
    } catch (err) {
      console.log(err);
      alert("Failed to download this submission.");
    }
  };

  // Reuses the existing teacher-scoped submissions endpoint (already
  // restricted server-side to this teacher's own classes via the JWT —
  // never a client-supplied teacherId) and narrows to the selected course
  // client-side, rather than adding a second, course-specific backend route.
  const loadSubmissions = async () => {
    setLoadingSubmissions(true);
    try {
      const res = await API.get("/student-submissions/teacher");
      setSubmissions((res.data?.data || []).filter((s) => s.courseId === course._id));
    } catch (err) {
      console.log(err);
      setSubmissions([]);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  const resetForm = () => {
    setLessonTitle("");
    setDescription("");
    setHasPrintedVersion(false);
    setFile(null);
    setCoverImage(null);
    setError("");
    setEditingId(null);
  };

  const startEdit = (material) => {
    setEditingId(material._id);
    setLessonTitle(material.lessonTitle);
    setDescription(material.description || "");
    setHasPrintedVersion(material.hasPrintedVersion);
    setFile(null);
    setCoverImage(null);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Optional cover image, shown on the student's Order Material cards.
  // Validated here for a fast message; the backend enforces the same rules.
  const validateAndSetCover = (f) => {
    setError("");
    if (!f) return;
    if (!COVER_TYPES.includes(f.type)) {
      setError("The cover image must be a JPG, PNG or WEBP file.");
      return;
    }
    if (f.size > MAX_COVER_BYTES) {
      setError("That cover image is larger than the 5 MB limit.");
      return;
    }
    setCoverImage(f);
  };

  const validateAndSet = (f) => {
    setError("");
    if (!f) return;
    if (f.type !== "application/pdf") {
      setError("Please choose a PDF file.");
      return;
    }
    if (f.size > MAX_BYTES) {
      setError("That file is larger than the 25 MB limit.");
      return;
    }
    setFile(f);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (saving) return;
    validateAndSet(e.dataTransfer.files?.[0]);
  };

  const handleSave = async () => {
    if (!lessonTitle.trim()) {
      setError("Lesson title is required.");
      return;
    }
    if (!editingId && !file) {
      setError("Choose a PDF file first.");
      return;
    }

    const form = new FormData();
    form.append("lessonTitle", lessonTitle);
    form.append("description", description);
    form.append("hasPrintedVersion", hasPrintedVersion);
    if (file) form.append("pdf", file);
    // Optional — omitted entirely when unchanged, so editing a material
    // without picking a new image keeps whatever cover it already had.
    if (coverImage) form.append("coverImage", coverImage);

    if (!editingId) {
      form.append("courseId", course._id);
      form.append("teacherId", course.teacherId);
    }

    setSaving(true);
    setError("");
    try {
      // No explicit Content-Type here on purpose: manually setting
      // "multipart/form-data" on a real browser FormData body makes axios
      // send that literal header without the required boundary= parameter,
      // which silently breaks file parsing server-side (fields/filename
      // still come through, but the actual file bytes are lost). Letting
      // the browser set Content-Type itself is the only way the boundary
      // is generated correctly. This was the root cause of materials
      // saving a database record but showing "File missing on server" on
      // download.
      if (editingId) {
        await API.put(`/study-materials/${editingId}`, form);
      } else {
        await API.post("/study-materials", form);
      }
      resetForm();
      loadMaterials();
    } catch (err) {
      console.log(err);
      setError(err.response?.data?.message || "Save failed. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (material) => {
    if (!window.confirm(`Delete "${material.lessonTitle}"? This cannot be undone.`)) return;
    try {
      await API.delete(`/study-materials/${material._id}`);
      if (editingId === material._id) resetForm();
      loadMaterials();
    } catch (err) {
      console.log(err);
      alert("Failed to delete this material.");
    }
  };

  // ---- theme tokens (same convention as TeacherUploadRecording.js) ----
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
  const htag = {
    display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 600,
    background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.16)",
    borderRadius: 999, padding: "5px 12px", color: "#fff",
  };

  return (
    <div className="container-fluid p-0" style={{ background: t.page, minHeight: "100vh" }}>
      <style>{CSS}</style>
      <div className="row g-0">
        <div className="col-lg-2">
          <TeacherSidebar />
        </div>

        <div className="col">
          <TeacherTopNavbar title="Study Materials" subtitle="Upload lesson PDFs for your students" />

          <div className="container-fluid p-4" style={{ background: t.page, minHeight: "calc(100vh - 80px)" }}>
            <div style={{ width: "100%" }}>
              <div className="d-flex align-items-center gap-3 mb-3">
                <button
                  onClick={backToClasses}
                  className="d-inline-flex align-items-center gap-2 border-0"
                  style={{ background: "none", color: t.textMuted, fontSize: 13, fontWeight: 600, cursor: "pointer" }}
                >
                  <ArrowLeft size={16} /> Back to My Classes
                </button>
                {/* Only offered when this page self-loaded its own course
                    list (reached via the sidebar) — the "Materials" button
                    flow from a specific course card never shows this. */}
                {!preselectedCourse && course && (
                  <button
                    onClick={() => setCourse(null)}
                    className="d-inline-flex align-items-center gap-2 border-0"
                    style={{ background: "none", color: COLORS.primary, fontSize: 13, fontWeight: 700, cursor: "pointer" }}
                  >
                    <ArrowLeftRight size={14} /> Change class
                  </button>
                )}
              </div>

              {!course ? (
                /* ================= COURSE PICKER ================= */
                <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
                  <h5 className="fw-bold mb-1" style={{ fontSize: 15, color: t.text }}>Select a class</h5>
                  <div style={{ fontSize: 12, color: t.textMuted, marginBottom: 18 }}>
                    Choose which of your classes to manage study materials for.
                  </div>
                  {loadingCourses ? (
                    <div style={{ color: t.textFaint, fontSize: 13 }}>Loading your classes…</div>
                  ) : courses.length === 0 ? (
                    <div className="rounded-3" style={{ background: t.surfaceSoft, color: t.textFaint, fontSize: 13, padding: "14px 16px" }}>
                      No active classes assigned to you yet.
                    </div>
                  ) : (
                    <div className="row g-3">
                      {courses.map((c) => (
                        <div className="col-md-6 col-lg-4 col-xl-3" key={c._id}>
                          <button
                            onClick={() => setCourse(c)}
                            className="tsm-mcard w-100 h-100 text-start rounded-4 border-0 d-flex flex-column"
                            style={{ background: t.surface, border: `1px solid ${t.border}`, padding: 20, cursor: "pointer", boxShadow: t.shadowSm }}
                          >
                            {/* colour varies by the full class label so every
                                class is distinguishable even when the subject
                                (e.g. all "ICT") is the same. */}
                            <div className="d-grid" style={{ width: 52, height: 52, borderRadius: 15, background: avatarFor(`${c.subject} ${c.grade} ${c.classType || ""}`), color: "#fff", placeItems: "center", marginBottom: 16, boxShadow: "0 8px 18px rgba(0,24,69,.16)" }}>
                              <MortarboardFill size={24} />
                            </div>
                            <div className="fw-bold" style={{ fontSize: 16, color: t.text, letterSpacing: "-.01em" }}>{c.subject}</div>
                            <div style={{ fontSize: 12, color: t.textMuted, fontWeight: 600, marginTop: 3 }}>{c.grade}{c.classType ? ` – ${c.classType}` : ""}</div>
                            <div className="d-flex align-items-center gap-2 mt-auto pt-3" style={{ borderTop: `1px solid ${t.border}`, fontSize: 12, fontWeight: 800, color: COLORS.primary, marginTop: 16 }}>
                              Manage materials
                              <ArrowLeft size={14} style={{ marginLeft: "auto", transform: "rotate(180deg)" }} />
                            </div>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <>
              {/* HERO */}
              <div
                className="rounded-4 p-4 mb-4"
                style={{
                  position: "relative", overflow: "hidden", color: "#fff",
                  background: `linear-gradient(120deg, ${COLORS.navy} 0%, ${COLORS.navy2} 60%, #123a7e 100%)`,
                  boxShadow: "0 12px 30px rgba(0,24,69,.22)",
                }}
              >
                <div aria-hidden style={{ position: "absolute", right: -50, top: -50, width: 200, height: 200, borderRadius: "50%", background: "radial-gradient(circle,rgba(255,146,4,.22),transparent 70%)" }} />
                <div className="d-flex align-items-center gap-3 flex-wrap" style={{ position: "relative" }}>
                  <div
                    className="d-grid flex-shrink-0"
                    style={{ width: 56, height: 56, borderRadius: 16, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.18)", placeItems: "center" }}
                  >
                    <FileEarmarkPdfFill size={26} color="#fff" />
                  </div>
                  <div>
                    <h2 className="fw-bold mb-0" style={{ fontSize: 21, letterSpacing: "-.02em" }}>
                      {course.subject || "Class"} — Study Materials
                    </h2>
                    <div className="d-flex gap-2 flex-wrap mt-2">
                      {gradeText && <span style={htag}><MortarboardFill size={13} /> {gradeText}</span>}
                      <span style={htag}>{materials.length} lesson{materials.length !== 1 ? "s" : ""} uploaded</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* UPLOAD / EDIT FORM */}
              <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
                <h5 className="fw-bold mb-3" style={{ fontSize: 15, color: t.text }}>
                  {editingId ? "Edit lesson" : "Upload a new lesson"}
                </h5>

                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Lesson title</label>
                    <input
                      type="text"
                      value={lessonTitle}
                      onChange={(e) => setLessonTitle(e.target.value)}
                      placeholder="e.g. Lesson 1 - Introduction"
                      style={{ width: "100%", fontSize: 13.5, color: t.text, background: t.surfaceSoft, border: `1px solid ${t.borderStrong}`, borderRadius: 13, padding: "12px 14px", outline: "none" }}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Printed version available?</label>
                    <div className="d-flex gap-2">
                      {[{ v: true, l: "Yes" }, { v: false, l: "No" }].map((opt) => (
                        <button
                          key={opt.l}
                          type="button"
                          onClick={() => setHasPrintedVersion(opt.v)}
                          style={{
                            ...btnBase, padding: "10px 20px", fontSize: 13,
                            ...(hasPrintedVersion === opt.v ? primaryBtn : ghostBtn),
                          }}
                        >
                          {opt.l}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="col-12">
                    <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Description</label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Optional notes about this lesson"
                      style={{ width: "100%", fontSize: 13.5, color: t.text, background: t.surfaceSoft, border: `1px solid ${t.borderStrong}`, borderRadius: 13, padding: "12px 14px", outline: "none", resize: "vertical" }}
                    />
                  </div>

                  {/* Optional cover image — shown on the students' Order
                      Material cards. Materials without one fall back to a
                      generated subject tile, so this is never required. */}
                  <div className="col-12">
                    <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>
                      Cover image <span style={{ fontWeight: 400, color: t.textMuted }}>— optional, shown when students order a printed copy</span>
                    </label>
                    <div className="d-flex align-items-center gap-3 flex-wrap">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => validateAndSetCover(e.target.files?.[0])}
                        style={{ fontSize: 12.5, color: t.text }}
                      />
                      {coverImage && (
                        <>
                          <img
                            src={URL.createObjectURL(coverImage)}
                            alt="Cover preview"
                            style={{ height: 46, width: 70, objectFit: "cover", borderRadius: 8, border: `1px solid ${t.borderStrong}` }}
                          />
                          <button
                            type="button"
                            onClick={() => setCoverImage(null)}
                            style={{ ...btnBase, ...ghostBtn, padding: "6px 14px", fontSize: 12 }}
                          >
                            Remove
                          </button>
                        </>
                      )}
                      {!coverImage && editingId && (
                        <span style={{ fontSize: 12, color: t.textMuted }}>
                          Keeping the current cover image.
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* dropzone */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => !saving && inputRef.current?.click()}
                  onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !saving) inputRef.current?.click(); }}
                  onDragOver={(e) => { e.preventDefault(); if (!saving) setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={onDrop}
                  className="rounded-4 text-center"
                  style={{
                    border: `2px dashed ${dragOver ? COLORS.primary : t.borderStrong}`,
                    background: dragOver ? "rgba(255,146,4,0.07)" : t.surfaceSoft,
                    padding: "28px 24px",
                    cursor: saving ? "not-allowed" : "pointer",
                  }}
                >
                  <CloudUpload size={28} color={COLORS.primary} className="mb-2" />
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: t.text }}>
                    {file ? file.name : editingId ? "Drop a new PDF to replace the current file (optional)" : "Drag & drop a PDF, or click to browse"}
                  </div>
                  {file && <div style={{ fontSize: 12, color: t.textMuted, marginTop: 4 }}>{bytesToSize(file.size)}</div>}
                  <input ref={inputRef} type="file" accept="application/pdf" hidden onChange={(e) => validateAndSet(e.target.files?.[0])} />
                </div>

                {error && (
                  <div className="rounded-3 mt-3 d-flex align-items-center gap-2" style={{ background: "rgba(229,38,47,0.10)", color: RED, border: "1px solid rgba(229,38,47,0.25)", padding: "10px 14px", fontSize: 12.5, fontWeight: 600 }}>
                    <XLg size={13} /> {error}
                  </div>
                )}

                <div className="d-flex gap-2 mt-3">
                  <button className="tsm-btn" style={{ ...btnBase, ...primaryBtn }} onClick={handleSave} disabled={saving}>
                    <CheckCircleFill size={16} />
                    {saving ? "Saving…" : editingId ? "Save changes" : "Upload lesson"}
                  </button>
                  {editingId && (
                    <button className="tsm-btn" style={{ ...btnBase, ...ghostBtn }} onClick={resetForm} disabled={saving}>
                      Cancel edit
                    </button>
                  )}
                </div>
              </div>

              {/* UPLOADED MATERIALS — CARD GRID */}
              <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
                <div className="d-flex align-items-center flex-wrap gap-2 mb-3">
                  <h5 className="fw-bold mb-0" style={{ fontSize: 15, color: t.text }}>Uploaded materials</h5>
                  {materials.length > 0 && (
                    <span className="ms-auto d-inline-flex align-items-center gap-2" style={{ fontSize: 12, color: t.textMuted, fontWeight: 500 }}>
                      <InfoCircleFill size={12} color={COLORS.primary} /> Click a material to see its submissions below
                    </span>
                  )}
                </div>

                {loading ? (
                  <div className="text-center py-4" style={{ color: t.textMuted, fontSize: 13 }}>Loading…</div>
                ) : materials.length === 0 ? (
                  <div className="text-center py-4" style={{ color: t.textFaint, fontSize: 13 }}>No lessons uploaded yet.</div>
                ) : (
                  <div className="row g-3">
                    {materials.map((m) => {
                      const isSelected = selectedMaterialId === m._id;
                      const count = submissionsFor(m._id).length;

                      return (
                        <div className="col-md-6 col-lg-4" key={m._id}>
                          <div
                            role="button"
                            tabIndex={0}
                            aria-pressed={isSelected}
                            title={isSelected ? "Click again to show all submissions" : "Show this material's student submissions"}
                            // Clicking the card selects it; clicking the selected
                            // card again clears the filter.
                            onClick={() => setSelectedMaterialId(isSelected ? null : m._id)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setSelectedMaterialId(isSelected ? null : m._id);
                              }
                            }}
                            className="tsm-mcard rounded-4 h-100"
                            style={{
                              background: isSelected ? "rgba(255,146,4,0.07)" : t.surfaceSoft,
                              border: isSelected ? `2px solid ${COLORS.primary}` : `1px solid ${t.border}`,
                              padding: isSelected ? 15 : 16,
                              cursor: "pointer",
                              boxShadow: isSelected ? "0 12px 26px rgba(255,146,4,.18)" : "none",
                            }}
                          >
                            {/* top row: pdf icon + submission count */}
                            <div className="d-flex align-items-start justify-content-between mb-3">
                              <div className="d-grid flex-shrink-0" style={{ width: 40, height: 40, borderRadius: 12, background: "rgba(255,146,4,0.14)", color: COLORS.primary, placeItems: "center" }}>
                                <FileEarmarkPdfFill size={18} />
                              </div>
                              {count > 0 && (
                                <span
                                  className="rounded-pill fw-bold"
                                  style={{ background: isSelected ? COLORS.primary : "rgba(255,146,4,0.16)", color: isSelected ? "#fff" : COLORS.primary, fontSize: 10, padding: "3px 9px" }}
                                >
                                  {count} submission{count !== 1 ? "s" : ""}
                                </span>
                              )}
                            </div>

                            {/* title + meta */}
                            <div className="fw-bold" style={{ fontSize: 13.5, color: t.text, lineHeight: 1.3, marginBottom: 5, wordBreak: "break-word" }}>{m.lessonTitle}</div>
                            <div style={{ fontSize: 11.5, color: t.textMuted }}>
                              Uploaded {new Date(m.uploadedDate).toLocaleDateString()}
                              {m.hasPrintedVersion && (
                                <span className="ms-2 d-inline-flex align-items-center gap-1" style={{ color: GREEN, fontWeight: 700 }}>
                                  <PrinterFill size={10} /> Printed copy
                                </span>
                              )}
                            </div>

                            {/* action row — stopPropagation so the row-level
                                click doesn't also fire when a button is pressed. */}
                            <div className="d-flex align-items-center gap-2 mt-3 pt-3" style={{ borderTop: `1px solid ${t.border}` }} onClick={(e) => e.stopPropagation()}>
                              {isSelected && (
                                <span className="d-inline-flex align-items-center gap-1 fw-bold" style={{ fontSize: 10.5, color: COLORS.primary }}>
                                  <Funnel size={11} /> Filtering below
                                </span>
                              )}
                              <div className="d-flex align-items-center gap-2 ms-auto">
                                <button
                                  title="Edit"
                                  className="tsm-btn"
                                  onClick={() => startEdit(m)}
                                  style={{ width: 32, height: 32, borderRadius: 9, border: `1px solid ${t.borderStrong}`, background: t.surface, color: t.text, cursor: "pointer", display: "grid", placeItems: "center" }}
                                >
                                  <PencilFill size={12} />
                                </button>
                                <button
                                  title="Delete"
                                  className="tsm-btn"
                                  onClick={() => handleDelete(m)}
                                  style={{ width: 32, height: 32, borderRadius: 9, border: "none", background: "rgba(229,38,47,0.10)", color: RED, cursor: "pointer", display: "grid", placeItems: "center" }}
                                >
                                  <TrashFill size={12} />
                                </button>
                                <a
                                  title="Download"
                                  className="tsm-btn"
                                  href={`${API_ORIGIN}/api/study-materials/${m._id}/download`}
                                  style={{ width: 32, height: 32, borderRadius: 9, border: `1px solid ${t.borderStrong}`, background: t.surface, color: t.text, display: "grid", placeItems: "center" }}
                                >
                                  <Download size={12} />
                                </a>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* STUDENT SUBMISSIONS — handwritten PDFs for this class only.
                  Already scoped server-side to this teacher's own classes
                  (GET /student-submissions/teacher, JWT-derived teacherId),
                  narrowed here to the currently selected course. */}
              <div className="rounded-4 p-4 mt-4" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
                <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                  <PeopleFill size={16} color={COLORS.primary} />
                  <h5 className="fw-bold mb-0" style={{ fontSize: 15, color: t.text }}>Student Submissions</h5>

                  {/* Makes the link between the two sections explicit: which
                      material the table is currently showing, and how to get
                      back to all of them. */}
                  {selectedMaterial ? (
                    <>
                      <span className="rounded-pill px-3 py-1 fw-bold" style={{ background: "rgba(255,146,4,0.14)", color: COLORS.primary, fontSize: 11.5 }}>
                        {selectedMaterial.lessonTitle}
                      </span>
                      <button
                        className="tsm-btn btn btn-sm rounded-pill fw-bold px-3 ms-auto"
                        style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.borderStrong}`, fontSize: 11.5 }}
                        onClick={() => setSelectedMaterialId(null)}
                      >
                        Show all
                      </button>
                    </>
                  ) : (
                    <span className="ms-auto" style={{ fontSize: 11.5, color: t.textMuted }}>
                      Showing all materials — click a material above to filter
                    </span>
                  )}
                </div>

                {loadingSubmissions ? (
                  <div className="text-center py-4" style={{ color: t.textMuted, fontSize: 13 }}>Loading…</div>
                ) : visibleSubmissions.length === 0 ? (
                  <div className="text-center py-4" style={{ color: t.textFaint, fontSize: 13 }}>
                    {selectedMaterial
                      ? `No student submissions for "${selectedMaterial.lessonTitle}" yet.`
                      : "No handwritten submissions for this class yet."}
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table align-middle mb-0" style={{ fontSize: 12.5 }}>
                      <thead>
                        <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                          {["Student", "Material", "Uploaded Date", "File", "Action"].map((h) => (
                            <th key={h} style={{ color: t.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", border: "none" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {visibleSubmissions.map((s) => (
                          <tr key={s._id} className="tsm-row" style={{ borderBottom: `1px solid ${t.border}` }}>
                            <td style={{ color: t.text, fontWeight: 600 }}>
                              <div className="d-flex align-items-center gap-2">
                                <div className="d-grid flex-shrink-0" style={{ width: 32, height: 32, borderRadius: 9, background: avatarFor(s.studentName || "Student"), color: "#fff", placeItems: "center", fontWeight: 800, fontSize: 11 }}>
                                  {initialsOf(s.studentName || "Student")}
                                </div>
                                {s.studentName || "Student"}
                              </div>
                            </td>
                            <td style={{ color: t.textMuted }}>{s.materialTitle}</td>
                            <td style={{ color: t.textMuted }}>{new Date(s.createdAt).toLocaleDateString()}</td>
                            <td className="text-truncate" style={{ color: t.textMuted, maxWidth: 160 }}>{s.fileName}</td>
                            <td>
                              <button
                                className="tsm-btn btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-1"
                                style={{ background: COLORS.navy, color: "#fff", fontSize: 11.5, padding: "6px 14px" }}
                                onClick={() => downloadSubmission(s)}
                              >
                                <Download size={11} /> Download
                              </button>
                            </td>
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
      </div>
    </div>
  );
}

export default TeacherStudyMaterials;