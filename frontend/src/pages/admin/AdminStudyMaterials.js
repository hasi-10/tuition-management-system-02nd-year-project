import React, { useState, useEffect, useMemo, useRef } from "react";
import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import API, { API_ORIGIN, openProtectedFile } from "../../services/api";

import {
  FileEarmarkPdfFill,
  MortarboardFill,
  PersonFill,
  TrashFill,
  PencilFill,
  Download,
  Eye,
  PrinterFill,
  PeopleFill,
  Search,
  InfoCircleFill,
  Funnel,
  XLg,
  CloudUpload,
  PlusLg,
  CheckCircleFill,
} from "react-bootstrap-icons";

// Same palette and visual language as pages/teacher/TeacherStudyMaterials.js —
// this is the admin-wide view of the very same data.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  navy2: "#0a2a63",
  white: "#FFFFFF",
};
const GREEN = "#16a34a";
const RED = "#e5262f";

// Same limits the Teacher upload form uses, mirrored from
// backend/middleware/materialUpload.js.
const MAX_BYTES = 25 * 1024 * 1024; // 25MB
const MAX_COVER_BYTES = 5 * 1024 * 1024; // 5MB
const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];

function bytesToSize(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i ? 1 : 0)} ${units[i]}`;
}

// Gradient avatars, deterministic from the name so a teacher always keeps
// the same colour across the page.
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
  .asm-mcard { transition: transform .15s ease, box-shadow .15s ease, border-color .15s ease; }
  .asm-mcard:hover { transform: translateY(-3px); box-shadow: 0 14px 30px rgba(0,24,69,.10); }
  .asm-btn { transition: transform .15s ease, filter .15s ease; }
  .asm-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.03); }
`;

function AdminStudyMaterials() {
  const darkMode = localStorage.getItem("theme") === "dark";
  const inputRef = useRef(null);

  const [materials, setMaterials] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ---- upload / edit form. Same fields as the Teacher form, plus a class
  // picker: a teacher's page already knows which class it is managing,
  // whereas an admin can upload for any class in the system. ----
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [courseId, setCourseId] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [description, setDescription] = useState("");
  const [hasPrintedVersion, setHasPrintedVersion] = useState(false);
  // Printed-copy price. Sent only when a printed version is offered.
  const [price, setPrice] = useState("");
  const [file, setFile] = useState(null);
  const [coverImage, setCoverImage] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [teacherFilter, setTeacherFilter] = useState("");

  // Selecting a material card narrows the submissions table below to that
  // one material — the same parent/child interaction the Teacher page uses.
  const [selectedMaterialId, setSelectedMaterialId] = useState(null);

  useEffect(() => {
    loadAll();
  }, []);

  // Both endpoints are already admin-scoped server-side (requireAuth +
  // requireRole("admin")), so this is the whole system's data with no
  // client-side trust involved. No new API was needed for this page.
  const loadAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [matRes, subRes, courseRes] = await Promise.all([
        API.get("/study-materials"),
        API.get("/student-submissions"),
        // Every class in the system — the admin can upload a lesson for any
        // of them. subject/grade/classType/teacherId all come from here, so
        // nothing about the material is typed twice.
        API.get("/courses"),
      ]);
      setMaterials(matRes.data?.data || []);
      setSubmissions(subRes.data?.data || []);
      setCourses(courseRes.data?.data || courseRes.data || []);
    } catch (err) {
      console.log(err);
      setError(err.response?.data?.message || "Could not load study materials.");
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setCourseId("");
    setLessonTitle("");
    setDescription("");
    setHasPrintedVersion(false);
    setPrice("");
    setFile(null);
    setCoverImage(null);
    setFormError("");
    setShowForm(false);
  };

  // Editing reuses this same form, pre-filled and saved via PUT instead of
  // POST — exactly how the Teacher page works, so there is one form, not two.
  const startEdit = (material) => {
    setEditingId(material._id);
    setCourseId(material.courseId?._id || material.courseId || "");
    setLessonTitle(material.lessonTitle || "");
    setDescription(material.description || "");
    setHasPrintedVersion(!!material.hasPrintedVersion);
    setPrice(material.price != null ? String(material.price) : "");
    setFile(null);
    setCoverImage(null);
    setFormError("");
    setFormSuccess("");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Validated here for a quick message; the backend enforces the same rules.
  const validateAndSet = (f) => {
    setFormError("");
    if (!f) return;
    if (f.type !== "application/pdf") return setFormError("Please choose a PDF file.");
    if (f.size > MAX_BYTES) return setFormError("That file is larger than the 25 MB limit.");
    setFile(f);
  };

  const validateAndSetCover = (f) => {
    setFormError("");
    if (!f) return;
    if (!COVER_TYPES.includes(f.type)) return setFormError("The cover image must be a JPG, PNG or WEBP file.");
    if (f.size > MAX_COVER_BYTES) return setFormError("That cover image is larger than the 5 MB limit.");
    setCoverImage(f);
  };

  // Posts to the SAME endpoint the Teacher page uses. subject, grade,
  // classType and the owning teacher are all derived server-side from the
  // chosen course, so an admin upload produces a record identical to a
  // teacher's — which is why it shows up in the Teacher and Student lists
  // without any extra work.
  const handleSave = async () => {
    if (!editingId && !courseId) return setFormError("Choose the class this lesson belongs to.");
    if (!lessonTitle.trim()) return setFormError("Lesson title is required.");
    if (!editingId && !file) return setFormError("Choose a PDF file first.");

    const course = courses.find((c) => c._id === courseId);

    const form = new FormData();
    form.append("lessonTitle", lessonTitle);
    form.append("description", description);
    form.append("hasPrintedVersion", hasPrintedVersion);
    if (hasPrintedVersion && price !== "") form.append("price", price);
    if (file) form.append("pdf", file);
    if (coverImage) form.append("coverImage", coverImage);
    if (!editingId) {
      form.append("courseId", courseId);
      form.append("teacherId", course?.teacherId || "");
    }

    setSaving(true);
    setFormError("");
    setFormSuccess("");
    try {
      // No explicit Content-Type: setting "multipart/form-data" by hand
      // omits the boundary and the file bytes are lost server-side.
      if (editingId) {
        await API.put(`/study-materials/${editingId}`, form);
      } else {
        await API.post("/study-materials", form);
      }
      setFormSuccess(editingId ? "Lesson updated successfully." : "Lesson uploaded successfully.");
      resetForm();
      loadAll();
    } catch (err) {
      console.log(err);
      setFormError(err.response?.data?.message || "Save failed. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (material) => {
    if (!window.confirm(`Delete "${material.lessonTitle}"? This cannot be undone.`)) return;
    try {
      await API.delete(`/study-materials/${material._id}`);
      if (selectedMaterialId === material._id) setSelectedMaterialId(null);
      loadAll();
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to delete this material.");
    }
  };

  const handleDeleteSubmission = async (submission) => {
    if (!window.confirm(`Delete ${submission.studentName || "this student"}'s submission?`)) return;
    try {
      await API.delete(`/student-submissions/${submission._id}`);
      loadAll();
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to delete this submission.");
    }
  };

  // Submission routes require a Bearer token, so a plain <a> can't open
  // them — they go through the shared JWT-attaching helper, which opens the
  // PDF for viewing rather than downloading it.
  const viewSubmission = async (submission) => {
    try {
      await openProtectedFile(API, `/student-submissions/${submission._id}/view`, { download: false });
    } catch (err) {
      console.log(err);
      alert("Could not open this submission.");
    }
  };

  // Submissions belonging to one material. studyMaterialId is the link
  // between a student's answer PDF and its parent material; it can arrive
  // as a raw id or populated, so both shapes are handled.
  const submissionsFor = (materialId) =>
    submissions.filter(
      (s) => String(s.studyMaterialId?._id || s.studyMaterialId || "") === String(materialId)
    );

  const subjects = useMemo(
    () => [...new Set(materials.map((m) => m.subject).filter(Boolean))].sort(),
    [materials]
  );
  const teachers = useMemo(
    () => [...new Set(materials.map((m) => m.teacherName).filter(Boolean))].sort(),
    [materials]
  );

  const visibleMaterials = materials.filter((m) => {
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      (m.lessonTitle || "").toLowerCase().includes(q) ||
      (m.subject || "").toLowerCase().includes(q) ||
      (m.teacherName || "").toLowerCase().includes(q) ||
      (m.grade || "").toLowerCase().includes(q);
    return (
      matchesQuery &&
      (!subjectFilter || m.subject === subjectFilter) &&
      (!teacherFilter || m.teacherName === teacherFilter)
    );
  });

  const selectedMaterial = materials.find((m) => m._id === selectedMaterialId) || null;
  const visibleSubmissions = selectedMaterialId ? submissionsFor(selectedMaterialId) : submissions;

  const printedCount = materials.filter((m) => m.hasPrintedVersion).length;

  // ---- theme tokens (identical set to TeacherStudyMaterials.js) ----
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

  const htag = {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    fontSize: 12,
    fontWeight: 600,
    background: "rgba(255,255,255,.12)",
    border: "1px solid rgba(255,255,255,.16)",
    borderRadius: 999,
    padding: "5px 12px",
    color: "#fff",
  };

  const fieldStyle = {
    fontSize: 13,
    color: t.text,
    background: t.surfaceSoft,
    border: `1px solid ${t.borderStrong}`,
    borderRadius: 13,
    padding: "10px 14px",
    outline: "none",
  };

  // Full-width variant used inside the upload/edit form.
  const formField = { ...fieldStyle, width: "100%", fontSize: 13.5, padding: "12px 14px" };

  const primaryBtn = { background: COLORS.primary, color: "#fff", border: "none", boxShadow: "0 10px 24px rgba(255,146,4,0.32)" };
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.borderStrong}` };
  const btnBase = {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    fontFamily: "inherit",
    fontWeight: 800,
    fontSize: 14,
    borderRadius: 999,
    padding: "13px 26px",
    cursor: "pointer",
  };

  // A stat tile. A plain function, not a nested component, so React does not
  // remount it (and drop focus from the filters) on every keystroke.
  const statTile = (label, value, Icon, accent) => (
    <div className="col-6 col-lg-3" key={label}>
      <div
        className="rounded-4 h-100 p-3 d-flex align-items-center gap-3"
        style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}
      >
        <div
          className="d-grid flex-shrink-0"
          style={{ width: 42, height: 42, borderRadius: 13, background: `${accent}1f`, color: accent, placeItems: "center" }}
        >
          <Icon size={18} />
        </div>
        <div>
          <div style={{ fontSize: 20, fontWeight: 800, color: t.text, lineHeight: 1 }}>{value}</div>
          <div style={{ fontSize: 11.5, color: t.textMuted, marginTop: 3 }}>{label}</div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <style>{CSS}</style>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />
        <div className="col" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Study Materials" subtitle="Every lesson uploaded across all classes and teachers" />

          <div className="container-fluid p-4">
            {/* ================= HERO ================= */}
            <div
              className="rounded-4 p-4 mb-4"
              style={{
                position: "relative",
                overflow: "hidden",
                color: "#fff",
                background: `linear-gradient(120deg, ${COLORS.navy} 0%, ${COLORS.navy2} 60%, #123a7e 100%)`,
                boxShadow: "0 12px 30px rgba(0,24,69,.22)",
              }}
            >
              <div
                aria-hidden
                style={{ position: "absolute", right: -50, top: -50, width: 200, height: 200, borderRadius: "50%", background: "radial-gradient(circle,rgba(255,146,4,.22),transparent 70%)" }}
              />
              <div className="d-flex align-items-center gap-3 flex-wrap" style={{ position: "relative" }}>
                <div
                  className="d-grid flex-shrink-0"
                  style={{ width: 56, height: 56, borderRadius: 16, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.18)", placeItems: "center" }}
                >
                  <FileEarmarkPdfFill size={26} color="#fff" />
                </div>
                <div>
                  <h2 className="fw-bold mb-0" style={{ fontSize: 21, letterSpacing: "-.02em" }}>
                    All Study Materials
                  </h2>
                  <div className="d-flex gap-2 flex-wrap mt-2">
                    <span style={htag}>{materials.length} lesson{materials.length !== 1 ? "s" : ""}</span>
                    <span style={htag}><PeopleFill size={13} /> {teachers.length} teacher{teachers.length !== 1 ? "s" : ""}</span>
                    <span style={htag}><MortarboardFill size={13} /> {subjects.length} subject{subjects.length !== 1 ? "s" : ""}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* ================= STATS ================= */}
            <div className="row g-3 mb-4">
              {statTile("Total materials", materials.length, FileEarmarkPdfFill, COLORS.primary)}
              {statTile("Printed copies offered", printedCount, PrinterFill, GREEN)}
              {statTile("Student submissions", submissions.length, PeopleFill, "#4f46e5")}
              {statTile("Teachers uploading", teachers.length, PersonFill, "#0ea5e9")}
            </div>

            {error && (
              <div className="rounded-3 mb-4 px-3 py-2" style={{ background: "rgba(229,38,47,.10)", color: RED, fontSize: 12.5, fontWeight: 600 }}>
                {error}
              </div>
            )}

            {formSuccess && !showForm && (
              <div className="rounded-3 mb-4 px-3 py-2 d-flex align-items-center gap-2" style={{ background: "rgba(22,163,74,.10)", color: GREEN, fontSize: 12.5, fontWeight: 600 }}>
                <CheckCircleFill size={13} /> {formSuccess}
              </div>
            )}

            {/* ================= UPLOAD / EDIT LESSON ================= */}
            <div className="d-flex justify-content-end mb-3">
              <button
                className="asm-btn"
                onClick={() => (showForm ? resetForm() : setShowForm(true))}
                style={{ ...btnBase, ...(showForm ? ghostBtn : primaryBtn) }}
              >
                {showForm ? <XLg size={15} /> : <PlusLg size={15} />}
                {showForm ? "Close" : "Upload lesson"}
              </button>
            </div>

            {showForm && (
              <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
                <h5 className="fw-bold mb-3" style={{ fontSize: 15, color: t.text }}>
                  {editingId ? "Edit lesson" : "Upload a new lesson"}
                </h5>

                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Class</label>
                    <select
                      value={courseId}
                      onChange={(e) => setCourseId(e.target.value)}
                      disabled={!!editingId}
                      style={{ ...formField, opacity: editingId ? 0.6 : 1 }}
                    >
                      <option value="">Select a class…</option>
                      {courses.map((c) => (
                        <option key={c._id} value={c._id}>
                          {c.subject} – {c.grade}{c.classType ? ` – ${c.classType}` : ""}
                          {c.teacherName ? ` · ${c.teacherName}` : ""}
                        </option>
                      ))}
                    </select>
                    <small style={{ fontSize: 11, color: t.textMuted }}>
                      {editingId
                        ? "The class cannot be changed when editing."
                        : "Subject, grade and the owning teacher come from the class."}
                    </small>
                  </div>

                  <div className="col-md-6">
                    <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Lesson title</label>
                    <input
                      type="text"
                      value={lessonTitle}
                      onChange={(e) => setLessonTitle(e.target.value)}
                      placeholder="e.g. Lesson 1 - Introduction"
                      style={formField}
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Printed version available?</label>
                    <div className="d-flex gap-2">
                      {[{ v: true, l: "Yes" }, { v: false, l: "No" }].map((opt) => (
                        <button
                          key={opt.l}
                          type="button"
                          className="asm-btn"
                          onClick={() => setHasPrintedVersion(opt.v)}
                          style={{ ...btnBase, padding: "10px 20px", fontSize: 13, ...(hasPrintedVersion === opt.v ? primaryBtn : ghostBtn) }}
                        >
                          {opt.l}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Price for the printed copy. The form could already mark a
                      material as printed but had no way to say what it costs,
                      so an admin-created printed material was offered to
                      students with no price at all. Only relevant when a
                      printed version is actually offered. */}
                  {hasPrintedVersion && (
                    <div className="col-md-6">
                      <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>
                        Printed copy price <span style={{ fontWeight: 400, color: t.textMuted }}>— Rs.</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        className="form-control"
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        placeholder="e.g. 1500"
                        style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.borderStrong}`, fontSize: 13 }}
                      />
                    </div>
                  )}

                  <div className="col-md-6">
                    <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>
                      Cover image <span style={{ fontWeight: 400, color: t.textMuted }}>— optional</span>
                    </label>
                    <div className="d-flex align-items-center gap-3 flex-wrap">
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => validateAndSetCover(e.target.files?.[0])}
                        style={{ fontSize: 12.5, color: t.text }}
                      />
                      {coverImage && (
                        <img
                          src={URL.createObjectURL(coverImage)}
                          alt="Cover preview"
                          style={{ height: 40, width: 62, objectFit: "cover", borderRadius: 8, border: `1px solid ${t.borderStrong}` }}
                        />
                      )}
                    </div>
                  </div>

                  <div className="col-12">
                    <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Description</label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Optional notes about this lesson"
                      style={{ ...formField, resize: "vertical" }}
                    />
                  </div>
                </div>

                {/* PDF dropzone — same interaction as the Teacher form */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => inputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      inputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => { e.preventDefault(); setDragOver(false); validateAndSet(e.dataTransfer.files?.[0]); }}
                  className="rounded-4 text-center"
                  style={{
                    border: `2px dashed ${dragOver ? COLORS.primary : t.borderStrong}`,
                    background: dragOver ? "rgba(255,146,4,0.06)" : t.surfaceSoft,
                    padding: "26px 18px",
                    cursor: "pointer",
                  }}
                >
                  <input
                    ref={inputRef}
                    type="file"
                    accept="application/pdf"
                    hidden
                    onChange={(e) => validateAndSet(e.target.files?.[0])}
                  />
                  <CloudUpload size={26} color={COLORS.primary} />
                  <div className="fw-bold mt-2" style={{ fontSize: 13, color: t.text }}>
                    {file
                      ? `${file.name} (${bytesToSize(file.size)})`
                      : editingId
                      ? "Drop a new PDF to replace the current file (optional)"
                      : "Drag & drop a PDF, or click to browse"}
                  </div>
                  <div style={{ fontSize: 11.5, color: t.textFaint, marginTop: 4 }}>PDF only · maximum 25 MB</div>
                </div>

                {formError && (
                  <div className="rounded-3 mt-3 px-3 py-2" style={{ background: "rgba(229,38,47,.10)", color: RED, fontSize: 12.5, fontWeight: 600 }}>
                    {formError}
                  </div>
                )}

                <div className="d-flex gap-2 mt-3">
                  <button className="asm-btn" style={{ ...btnBase, ...primaryBtn }} onClick={handleSave} disabled={saving}>
                    <CloudUpload size={15} />
                    {saving ? "Saving…" : editingId ? "Save changes" : "Upload lesson"}
                  </button>
                  <button className="asm-btn" style={{ ...btnBase, ...ghostBtn }} onClick={resetForm} disabled={saving}>
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* ================= MATERIALS ================= */}
            <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
              <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                <h5 className="fw-bold mb-0 me-auto" style={{ fontSize: 15, color: t.text }}>
                  Uploaded materials
                  <span style={{ fontWeight: 500, fontSize: 12.5, color: t.textMuted }}> · {visibleMaterials.length} shown</span>
                </h5>

                <div className="position-relative">
                  <Search size={13} style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: t.textFaint }} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search lesson, subject, teacher…"
                    style={{ ...fieldStyle, paddingLeft: 34, minWidth: 250 }}
                  />
                </div>

                <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} style={fieldStyle}>
                  <option value="">All subjects</option>
                  {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>

                <select value={teacherFilter} onChange={(e) => setTeacherFilter(e.target.value)} style={fieldStyle}>
                  <option value="">All teachers</option>
                  {teachers.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              {!loading && materials.length > 0 && (
                <div className="mb-3">
                  <span className="d-inline-flex align-items-center gap-2" style={{ fontSize: 11.5, color: t.textMuted }}>
                    <InfoCircleFill size={12} color={COLORS.primary} /> Click a material to see its submissions below
                  </span>
                </div>
              )}

              {loading ? (
                <div className="text-center py-4" style={{ color: t.textMuted, fontSize: 13 }}>Loading…</div>
              ) : visibleMaterials.length === 0 ? (
                <div className="text-center py-4" style={{ color: t.textFaint, fontSize: 13 }}>
                  {materials.length === 0 ? "No study materials have been uploaded yet." : "No materials match these filters."}
                </div>
              ) : (
                <div className="row g-3">
                  {visibleMaterials.map((m) => {
                    const isSelected = selectedMaterialId === m._id;
                    const count = submissionsFor(m._id).length;
                    const classLine = `${m.grade || ""}${m.classType ? ` – ${m.classType}` : ""}`;

                    return (
                      <div className="col-md-6 col-lg-4" key={m._id}>
                        <div
                          role="button"
                          tabIndex={0}
                          aria-pressed={isSelected}
                          title={isSelected ? "Click again to show all submissions" : "Show this material's student submissions"}
                          onClick={() => setSelectedMaterialId(isSelected ? null : m._id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelectedMaterialId(isSelected ? null : m._id);
                            }
                          }}
                          className="asm-mcard rounded-4 h-100"
                          style={{
                            background: isSelected ? "rgba(255,146,4,0.07)" : t.surfaceSoft,
                            border: isSelected ? `2px solid ${COLORS.primary}` : `1px solid ${t.border}`,
                            padding: isSelected ? 15 : 16,
                            cursor: "pointer",
                            boxShadow: isSelected ? "0 12px 26px rgba(255,146,4,.18)" : "none",
                          }}
                        >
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

                          <div className="fw-bold" style={{ fontSize: 13.5, color: t.text, lineHeight: 1.3, marginBottom: 6, wordBreak: "break-word" }}>
                            {m.lessonTitle}
                          </div>

                          {/* teacher + class — the two things the admin view
                              adds over the teacher's own page */}
                          <div className="d-flex align-items-center gap-2 mb-2">
                            <div
                              className="d-grid flex-shrink-0 fw-bold"
                              style={{ width: 24, height: 24, borderRadius: 8, background: avatarFor(m.teacherName || "T"), color: "#fff", placeItems: "center", fontSize: 9.5 }}
                            >
                              {initialsOf(m.teacherName)}
                            </div>
                            <span style={{ fontSize: 11.5, color: t.textMuted, fontWeight: 600 }}>{m.teacherName || "Teacher"}</span>
                          </div>

                          <div className="d-flex flex-wrap gap-2 mb-2">
                            <span className="rounded-pill fw-bold" style={{ background: "rgba(255,146,4,0.12)", color: COLORS.primary, fontSize: 10, padding: "2px 9px" }}>
                              {m.subject}
                            </span>
                            {classLine.trim() && (
                              <span className="rounded-pill fw-bold" style={{ background: t.surface, border: `1px solid ${t.border}`, color: t.textMuted, fontSize: 10, padding: "2px 9px" }}>
                                {classLine}
                              </span>
                            )}
                          </div>

                          <div style={{ fontSize: 11.5, color: t.textMuted }}>
                            Uploaded {new Date(m.uploadedDate || m.createdAt).toLocaleDateString()}
                            {m.hasPrintedVersion && (
                              <span className="ms-2 d-inline-flex align-items-center gap-1" style={{ color: GREEN, fontWeight: 700 }}>
                                <PrinterFill size={10} /> Printed copy
                              </span>
                            )}
                          </div>

                          {/* stopPropagation so a button press doesn't also
                              toggle the card's selection */}
                          <div className="d-flex align-items-center gap-2 mt-3 pt-3" style={{ borderTop: `1px solid ${t.border}` }} onClick={(e) => e.stopPropagation()}>
                            {isSelected && (
                              <span className="d-inline-flex align-items-center gap-1 fw-bold" style={{ fontSize: 10.5, color: COLORS.primary }}>
                                <Funnel size={11} /> Filtering below
                              </span>
                            )}
                            <div className="d-flex align-items-center gap-2 ms-auto">
                              <button
                                title="Edit"
                                className="asm-btn"
                                onClick={() => startEdit(m)}
                                style={{ width: 32, height: 32, borderRadius: 9, border: `1px solid ${t.borderStrong}`, background: t.surface, color: t.text, cursor: "pointer", display: "grid", placeItems: "center" }}
                              >
                                <PencilFill size={12} />
                              </button>
                              <a
                                title="View PDF"
                                className="asm-btn"
                                href={`${API_ORIGIN}/api/study-materials/${m._id}/view`}
                                target="_blank"
                                rel="noreferrer"
                                style={{ width: 32, height: 32, borderRadius: 9, border: `1px solid ${t.borderStrong}`, background: t.surface, color: t.text, display: "grid", placeItems: "center" }}
                              >
                                <Eye size={12} />
                              </a>
                              <a
                                title="Download"
                                className="asm-btn"
                                href={`${API_ORIGIN}/api/study-materials/${m._id}/download`}
                                style={{ width: 32, height: 32, borderRadius: 9, border: `1px solid ${t.borderStrong}`, background: t.surface, color: t.text, display: "grid", placeItems: "center" }}
                              >
                                <Download size={12} />
                              </a>
                              <button
                                title="Delete"
                                className="asm-btn"
                                onClick={() => handleDelete(m)}
                                style={{ width: 32, height: 32, borderRadius: 9, border: "none", background: "rgba(229,38,47,0.10)", color: RED, cursor: "pointer", display: "grid", placeItems: "center" }}
                              >
                                <TrashFill size={12} />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ================= STUDENT SUBMISSIONS ================= */}
            <div className="rounded-4 p-4 mt-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
              <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                <PeopleFill size={16} color={COLORS.primary} />
                <h5 className="fw-bold mb-0" style={{ fontSize: 15, color: t.text }}>Student Submissions</h5>

                {selectedMaterial ? (
                  <>
                    <span className="rounded-pill px-3 py-1 fw-bold" style={{ background: "rgba(255,146,4,0.14)", color: COLORS.primary, fontSize: 11.5 }}>
                      {selectedMaterial.lessonTitle}
                    </span>
                    <button
                      className="btn btn-sm rounded-pill fw-bold px-3 ms-auto d-inline-flex align-items-center gap-2"
                      style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.borderStrong}`, fontSize: 11.5 }}
                      onClick={() => setSelectedMaterialId(null)}
                    >
                      <XLg size={11} /> Show all
                    </button>
                  </>
                ) : (
                  <span className="ms-auto" style={{ fontSize: 11.5, color: t.textMuted }}>
                    Showing all materials — click a material above to filter
                  </span>
                )}
              </div>

              {loading ? (
                <div className="text-center py-4" style={{ color: t.textMuted, fontSize: 13 }}>Loading…</div>
              ) : visibleSubmissions.length === 0 ? (
                <div className="text-center py-4" style={{ color: t.textFaint, fontSize: 13 }}>
                  {selectedMaterial
                    ? `No student submissions for "${selectedMaterial.lessonTitle}" yet.`
                    : "No student submissions yet."}
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table align-middle mb-0" style={{ fontSize: 12.5 }}>
                    <thead>
                      <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                        {["Student", "Material", "Class", "Uploaded Date", "File", "Action"].map((h) => (
                          <th key={h} style={{ color: t.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", border: "none" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {visibleSubmissions.map((s) => (
                        <tr key={s._id} style={{ borderBottom: `1px solid ${t.border}` }}>
                          <td>
                            <div className="d-flex align-items-center gap-2">
                              <div
                                className="d-grid flex-shrink-0 fw-bold"
                                style={{ width: 28, height: 28, borderRadius: 9, background: avatarFor(s.studentName || "S"), color: "#fff", placeItems: "center", fontSize: 10 }}
                              >
                                {initialsOf(s.studentName)}
                              </div>
                              <span style={{ color: t.text, fontWeight: 600 }}>{s.studentName || "Student"}</span>
                            </div>
                          </td>
                          <td style={{ color: t.textMuted }}>{s.materialTitle}</td>
                          <td style={{ color: t.textMuted }}>
                            {s.subject}
                            {s.grade ? ` · ${s.grade}` : ""}
                          </td>
                          <td style={{ color: t.textMuted }}>{new Date(s.createdAt).toLocaleDateString()}</td>
                          <td className="text-truncate" style={{ color: t.textMuted, maxWidth: 180 }}>{s.fileName}</td>
                          <td>
                            <div className="d-flex align-items-center gap-2">
                              <button
                                className="btn btn-sm rounded-pill fw-bold border-0 d-inline-flex align-items-center gap-1 asm-btn"
                                style={{ background: COLORS.navy, color: "#fff", fontSize: 11.5, padding: "6px 14px" }}
                                onClick={() => viewSubmission(s)}
                              >
                                <Eye size={11} /> View
                              </button>
                              <button
                                title="Delete submission"
                                className="asm-btn"
                                onClick={() => handleDeleteSubmission(s)}
                                style={{ width: 28, height: 28, borderRadius: 9, border: "none", background: "rgba(229,38,47,0.10)", color: RED, cursor: "pointer", display: "grid", placeItems: "center" }}
                              >
                                <TrashFill size={11} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminStudyMaterials;
