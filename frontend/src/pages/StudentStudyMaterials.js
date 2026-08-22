import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import StudentSidebar from "../components/StudentSlidebar";
import StudentTopBar from "../components/StudentTopBar";
import API, { API_ORIGIN, openProtectedFile } from "../services/api";
import {
  BookHalf,
  FileEarmarkPdfFill,
  Download,
  MortarboardFill,
  PersonFill,
  CalendarMonth,
  CloudUploadFill,
  CheckCircleFill,
  ExclamationTriangleFill,
  Search,
  Eye,
  ChevronLeft,
  ChevronRight,
} from "react-bootstrap-icons";

// Brand palette — matches every other student page (StudentResult.js,
// StudentQuizResults.js).
const COLORS = {
  primary: "#FF9204",
  primaryDark: "#E67E00",
  navy: "#001845",
  navy2: "#0a2a63",
  bg: "#F8FAFC",
  white: "#FFFFFF",
  green: "#10b981",
  red: "#ef4444",
};

const MAX_BYTES = 25 * 1024 * 1024; // 25MB, matching backend/middleware/materialUpload.js — the same limit the Teacher upload page already enforces.

// Gradient avatars per course — deterministic from the subject name so the
// same course always keeps the same colour.
const AVATAR_GRADIENTS = [
  "linear-gradient(135deg,#4f46e5,#6366f1)",
  "linear-gradient(135deg,#0ea5e9,#38bdf8)",
  "linear-gradient(135deg,#FF9204,#E67E00)",
  "linear-gradient(135deg,#16a34a,#22c55e)",
  "linear-gradient(135deg,#db2777,#f472b6)",
  "linear-gradient(135deg,#0891b2,#22d3ee)",
];
function avatarFor(name = "") {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 997;
  return AVATAR_GRADIENTS[h % AVATAR_GRADIENTS.length];
}
function initialsOf(name = "") {
  return name.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();
}

function bytesToSize(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i ? 1 : 0)} ${units[i]}`;
}

const CSS = `
  .sm-card { transition: transform .2s ease, box-shadow .2s ease; }
  .sm-row { transition: background .15s ease; }
  .sm-btn { transition: transform .15s ease, filter .15s ease; }
  .sm-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.04); }
  .sm-btn:disabled { opacity: .5; cursor: not-allowed; }
  .sm-drop { transition: border-color .2s ease, background .2s ease; }
`;

// Student Study Materials — reuses the existing StudyMaterial data (the
// same collection/APIs Admin and Teacher already use) scoped to the
// student's own enrolled courses, plus a new, purpose-built handwritten
// PDF submission flow (StudentMaterialSubmission — a separate model from
// the Quiz Submission model, since this has no scoring at all).
function StudentStudyMaterials() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [student, setStudent] = useState({ fullName: "", profileImage: "" });
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState(null);

  const [enrolledCourses, setEnrolledCourses] = useState([]); // [{ _id, subject, grade, classType, teacherName }]
  const [materialsByCourse, setMaterialsByCourse] = useState({}); // courseId -> [material]
  // courseId -> why that course's materials could not be loaded (e.g. its
  // monthly payment expired). Lets the UI say so instead of just showing an
  // empty list, which reads as a broken page.
  const [blockedCourses, setBlockedCourses] = useState({});
  const [mySubmissions, setMySubmissions] = useState([]);

  // Which sub-view is open: the landing hub with two cards, the materials
  // browser, or the handwritten-work submission area.
  const [view, setView] = useState("home"); // "home" | "materials" | "submit"

  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  // ---- Submit Handwritten Work form ----
  const [uploadCourseId, setUploadCourseId] = useState("");
  const [uploadMaterialId, setUploadMaterialId] = useState("");
  const [uploadFile, setUploadFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadProfile();
    loadAll();
  }, []);

  const loadProfile = async () => {
    try {
      const email = localStorage.getItem("email");
      const res = await API.get(`/auth/profile/${email}`);
      setStudent(res.data.data);
    } catch (err) {
      console.log(err);
    }
  };

  // Enrolled courses -> materials for each -> "My Submissions". Every
  // material list request goes through the existing, now JWT-scoped
  // /study-materials/course/:courseId endpoint (see studyMaterialRoutes.js) —
  // a student can never see materials for a course they aren't actively
  // enrolled in, exactly the same access rule the Teacher/Admin path
  // already enforces, now also verified against the real JWT identity
  // rather than a trusted query param.
  const loadAll = async () => {
    setLoading(true);
    setAccessError(null);
    try {
      const email = localStorage.getItem("email");
      const studentId = localStorage.getItem("userId");

      const enrollRes = await API.get(`/enrollments/${email}`, { skipPaymentRedirect: true });
      const enrollments = Array.isArray(enrollRes.data) ? enrollRes.data : [];
      const courses = enrollments.filter((e) => e.courseId).map((e) => e.courseId);
      setEnrolledCourses(courses);

      // Each course is fetched separately, and one course failing must not
      // blank the whole page. Previously a failure was swallowed into an
      // empty list, so a course whose payment had expired looked exactly
      // like a course with no materials — an empty dropdown and no reason
      // given. The reason is now captured per course and surfaced below.
      const blocked = {};
      const materialsEntries = await Promise.all(
        courses.map(async (c) => {
          try {
            const res = await API.get(`/study-materials/course/${c._id}`, {
              // withFile drops printed-copy-ONLY entries server-side, so they
              // are never sent to this page at all. The client-side filter
              // below is kept as a second line of defence for any cached or
              // older response.
              params: { studentId, withFile: true },
              skipPaymentRedirect: true,
            });
            // Printed-copy-only entries are excluded here. Those are created
            // on Order Material to be ordered as a hard copy — they carry no
            // lesson file at all (no pdfUrl, no driveFileId), so listing them
            // under "My Class Tutes" gave the student nothing to open and a
            // "Submit Your Answer" action with no paper to answer.
            //
            // A real lesson that ALSO offers a printed copy still has its
            // file, so it keeps appearing here as normal — this filters on
            // "has a file", not on hasPrintedVersion.
            const withFiles = (res.data?.data || []).filter((m) => m.pdfUrl || m.driveFileId);
            return [c._id, withFiles];
          } catch (err) {
            blocked[c._id] =
              err.response?.status === 403
                ? err.response.data?.message || "Your payment for this course has expired."
                : "Could not load materials for this course.";
            return [c._id, []];
          }
        })
      );
      const byCourse = Object.fromEntries(materialsEntries);
      setMaterialsByCourse(byCourse);
      setBlockedCourses(blocked);

      // Land on a class the student can actually submit for. Without this
      // the form opens on whichever course happens to be first — often one
      // with no materials or an expired payment — and the Material dropdown
      // looks broken even though other classes are fine.
      setUploadCourseId((current) => {
        if (current && (byCourse[current] || []).length) return current;
        const usable = courses.find((c) => (byCourse[c._id] || []).length > 0);
        return usable ? usable._id : current;
      });

      const subsRes = await API.get("/student-submissions/my", { skipPaymentRedirect: true });
      setMySubmissions(subsRes.data?.data || []);
    } catch (err) {
      console.log(err);
      if (err.response?.status === 403) {
        setAccessError(err.response.data?.message || "Payment Expired");
      }
    } finally {
      setLoading(false);
    }
  };

  // ---- theme tokens ----
  const t = {
    page: darkMode
      ? "linear-gradient(145deg,#00081a 0%,#050d22 100%)"
      : "linear-gradient(145deg,#F4F6FB 0%,#eef2f7 100%)",
    surface: darkMode ? "rgba(255,255,255,0.06)" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.04)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.09)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "#64748b",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "#94a3b8",
  };
  const fieldStyle = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };

  const classLabel = (c) => `${c.grade}${c.classType ? ` – ${c.classType}` : ""}`;

  // Flat list (course + material) for filtering — the grouped view below
  // re-derives its groups from this same filtered set.
  const flatMaterials = useMemo(() => {
    return enrolledCourses.flatMap((c) =>
      (materialsByCourse[c._id] || []).map((m) => ({ ...m, course: c }))
    );
  }, [enrolledCourses, materialsByCourse]);

  const subjects = useMemo(() => [...new Set(enrolledCourses.map((c) => c.subject))].sort(), [enrolledCourses]);
  const classes = useMemo(() => [...new Set(enrolledCourses.map((c) => classLabel(c)))].sort(), [enrolledCourses]);

  const filteredMaterials = useMemo(() => {
    return flatMaterials.filter((m) => {
      if (subjectFilter && m.course.subject !== subjectFilter) return false;
      if (classFilter && classLabel(m.course) !== classFilter) return false;
      if (typeFilter && typeFilter !== "PDF") return false; // every material is a PDF today
      if (search && !m.lessonTitle.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [flatMaterials, subjectFilter, classFilter, typeFilter, search]);

  const groupedByCourse = useMemo(() => {
    const map = {};
    filteredMaterials.forEach((m) => {
      const key = m.course._id;
      if (!map[key]) map[key] = { course: m.course, materials: [] };
      map[key].materials.push(m);
    });
    return Object.values(map);
  }, [filteredMaterials]);

  // Materials available to submit handwritten work for, scoped to the
  // course picked in the submission form.
  const materialsForUploadCourse = uploadCourseId ? materialsByCourse[uploadCourseId] || [] : [];

  // What the Material dropdown says when it has nothing to offer.
  const materialPlaceholder = !uploadCourseId
    ? "Select a course first…"
    : materialsForUploadCourse.length === 0
    ? blockedCourses[uploadCourseId]
      ? "Unavailable for this class"
      : "No materials in this class"
    : "Select a material…";

  const validateAndSetFile = (f) => {
    setUploadError("");
    if (!f) return;
    if (f.type !== "application/pdf") {
      setUploadError("Please choose a PDF file.");
      return;
    }
    if (f.size > MAX_BYTES) {
      setUploadError("That file is larger than the 25 MB limit.");
      return;
    }
    setUploadFile(f);
  };

  const handleSubmitWork = async () => {
    if (!uploadCourseId || !uploadMaterialId) {
      setUploadError("Please select a course and a material.");
      return;
    }
    if (!uploadFile) {
      setUploadError("Choose a PDF file first.");
      return;
    }
    const form = new FormData();
    form.append("courseId", uploadCourseId);
    form.append("studyMaterialId", uploadMaterialId);
    form.append("pdf", uploadFile);

    setUploading(true);
    setUploadError("");
    try {
      // No explicit Content-Type here on purpose: manually setting
      // "multipart/form-data" on a real browser FormData body makes axios
      // send that literal header without the required boundary= parameter,
      // which silently breaks file parsing server-side (fields/filename
      // still come through, but the actual file bytes are lost). Letting
      // the browser set Content-Type itself is the only way the boundary
      // is generated correctly.
      await API.post("/student-submissions", form);
      setUploadCourseId("");
      setUploadMaterialId("");
      setUploadFile(null);
      loadAll();
    } catch (err) {
      console.log(err);
      setUploadError(err.response?.data?.message || "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  // /student-submissions/:id/download requires a real Bearer token
  // (requireAuth), which a plain <a href> can't attach — so the request
  // goes through the shared, JWT-attaching API instance. openProtectedFile
  // handles both a cloud-stored file (signed URL) and a pre-migration
  // local one (raw bytes); see services/api.js.
  const downloadMySubmission = async (submission) => {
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

  // ---- small presentational pieces ----
  const StatTile = ({ n, label, color }) => (
    <div className="rounded-4 text-center px-3 py-2" style={{ background: t.surfaceSoft, border: `1px solid ${t.border}`, minWidth: 96 }}>
      <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1, color }}>{n}</div>
      <div style={{ fontSize: 10.5, fontWeight: 700, color: t.textMuted, marginTop: 5, textTransform: "uppercase", letterSpacing: ".04em" }}>{label}</div>
    </div>
  );

  const SectionHead = ({ icon, tint, title, count }) => (
    <div className="d-flex align-items-center gap-2 mb-3" style={{ marginTop: 4 }}>
      <div className="d-flex align-items-center justify-content-center rounded-3" style={{ width: 34, height: 34, background: tint.bg, color: tint.fg }}>
        {icon}
      </div>
      <h5 className="fw-bold mb-0" style={{ color: t.text, fontSize: 16, letterSpacing: "-.01em" }}>{title}</h5>
      {count != null && (
        <span className="rounded-pill" style={{ fontSize: 12, fontWeight: 700, color: t.textMuted, background: t.surfaceSoft, border: `1px solid ${t.border}`, padding: "3px 11px" }}>{count}</span>
      )}
    </div>
  );

  // Shared hero header — subtitle changes per view.
  const Hero = ({ subtitle }) => (
    <div
      className="rounded-4 p-4 mb-4 d-flex align-items-center gap-3 flex-wrap position-relative sm-card"
      style={{ background: t.surface, border: `1px solid ${t.border}`, overflow: "hidden", boxShadow: "0 10px 30px rgba(0,24,69,.05)" }}
    >
      <div aria-hidden style={{ position: "absolute", right: -60, top: -60, width: 220, height: 220, background: "radial-gradient(circle,rgba(255,146,4,.12),transparent 70%)" }} />
      <div className="d-flex align-items-center justify-content-center rounded-4 flex-shrink-0" style={{ width: 64, height: 64, background: `linear-gradient(135deg,${COLORS.navy},${COLORS.navy2})`, boxShadow: "0 10px 22px rgba(0,24,69,.28)" }}>
        <MortarboardFill size={30} color="#fff" />
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".14em", textTransform: "uppercase", color: COLORS.primaryDark }}>Learning Hub</div>
        <h3 className="fw-bold mb-1" style={{ color: t.text, fontSize: 24, letterSpacing: "-.02em" }}>Papers</h3>
        <p className="mb-0" style={{ color: t.textMuted, fontSize: 13.5 }}>{subtitle}</p>
      </div>
      <div className="d-flex gap-2 ms-auto flex-wrap">
        <StatTile n={flatMaterials.length} label="Materials" color={COLORS.primaryDark} />
        <StatTile n={enrolledCourses.length} label="Classes" color={t.text} />
        <StatTile n={mySubmissions.length} label="Submitted" color={COLORS.green} />
      </div>
    </div>
  );

  // Back bar shown at the top of each sub-view.
  const BackBar = ({ title }) => (
    <div className="d-flex align-items-center gap-3 mb-4">
      <button
        className="sm-btn d-inline-flex align-items-center gap-2 rounded-pill fw-bold"
        onClick={() => setView("home")}
        style={{ background: t.surface, color: t.text, border: `1px solid ${t.border}`, padding: "9px 16px", fontSize: 13, cursor: "pointer", boxShadow: "0 4px 12px rgba(0,24,69,.05)" }}
      >
        <ChevronLeft size={13} /> Back
      </button>
      <h4 className="fw-bold mb-0" style={{ color: t.text, fontSize: 20, letterSpacing: "-.01em" }}>{title}</h4>
    </div>
  );

  // Landing card — one per action.
  const HubCard = ({ variant, icon, title, desc, pill, cta, onClick }) => {
    const orange = variant === "orange";
    return (
      <div
        className="sm-card rounded-4 h-100 d-flex flex-column position-relative"
        onClick={onClick}
        role="button"
        style={{ background: t.surface, border: `1px solid ${t.border}`, overflow: "hidden", boxShadow: "0 8px 26px rgba(0,24,69,.06)", padding: "32px 30px", cursor: "pointer", minHeight: 250 }}
      >
        <div aria-hidden style={{ position: "absolute", right: -40, top: -40, width: 200, height: 200, borderRadius: "50%", background: orange ? "radial-gradient(circle,rgba(255,146,4,.16),transparent 70%)" : "radial-gradient(circle,rgba(0,24,69,.12),transparent 70%)" }} />
        <div className="d-flex align-items-center justify-content-center rounded-4" style={{ width: 66, height: 66, marginBottom: 20, position: "relative", zIndex: 1, background: orange ? `linear-gradient(135deg,${COLORS.primary},${COLORS.primaryDark})` : `linear-gradient(135deg,${COLORS.navy},${COLORS.navy2})`, boxShadow: orange ? "0 12px 26px rgba(255,146,4,.34)" : "0 12px 26px rgba(0,24,69,.3)" }}>
          {icon}
        </div>
        <h4 className="fw-bold mb-2" style={{ color: t.text, fontSize: 21, letterSpacing: "-.015em", position: "relative", zIndex: 1 }}>{title}</h4>
        <p className="mb-0" style={{ color: t.textMuted, fontSize: 13.5, lineHeight: 1.55, position: "relative", zIndex: 1, maxWidth: 330 }}>{desc}</p>
        <div className="d-flex align-items-center gap-2 mt-auto pt-4" style={{ position: "relative", zIndex: 1 }}>
          <span className="rounded-pill fw-bold" style={{ fontSize: 12, padding: "7px 15px", background: orange ? "rgba(255,146,4,.13)" : "rgba(16,185,129,.13)", color: orange ? COLORS.primaryDark : COLORS.green }}>{pill}</span>
          <span className="ms-auto d-inline-flex align-items-center gap-2 fw-bold" style={{ fontSize: 13.5, color: orange ? COLORS.primaryDark : COLORS.navy }}>
            {cta} <ChevronRight size={15} />
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <style>{CSS}</style>
      <StudentSidebar />

      <div className="flex-grow-1" style={{ background: t.page, minHeight: "100vh", overflowY: "auto", height: "100vh" }}>
        <div className="px-5">
          <StudentTopBar darkMode={darkMode} student={student} title="Papers" subtitle="" />
        </div>

        <div className="container-fluid px-5 pt-4 pb-5">
          {loading ? (
            <div className="text-center py-5" style={{ color: t.textMuted }}>Loading study materials...</div>
          ) : accessError ? (
            <div className="rounded-4 p-4 text-center sm-card" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <div className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3" style={{ width: 64, height: 64, background: "rgba(239,68,68,0.12)" }}>
                <ExclamationTriangleFill size={28} color={COLORS.red} />
              </div>
              <h5 className="fw-bold mb-2" style={{ color: t.text }}>Payment Expired</h5>
              <p className="mb-3" style={{ color: t.textMuted, fontSize: 13.5, maxWidth: 460, margin: "0 auto" }}>{accessError}</p>
              <button className="btn rounded-pill fw-bold border-0 sm-btn" style={{ background: COLORS.primary, color: COLORS.white, fontSize: 13.5, padding: "10px 26px" }} onClick={() => navigate("/payment")}>
                Renew Payment
              </button>
            </div>
          ) : enrolledCourses.length === 0 ? (
            <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <BookHalf size={40} color={t.textFaint} className="mb-3" />
              <h6 className="fw-bold mb-1" style={{ color: t.text }}>No enrolled classes yet</h6>
              <small style={{ color: t.textMuted }}>Enroll in a course to see its study materials here.</small>
            </div>
          ) : view === "home" ? (
            /* ================= LANDING HUB ================= */
            <>
              <Hero subtitle="Choose what you'd like to do." />
              <div className="row g-4">
                <div className="col-lg-6">
                  <HubCard
                    variant="orange"
                    icon={<BookHalf size={30} color="#fff" />}
                    title="My Class Tutes"
                    
                    pill={`${flatMaterials.length} file${flatMaterials.length !== 1 ? "s" : ""} · ${enrolledCourses.length} class${enrolledCourses.length !== 1 ? "es" : ""}`}
                    cta="View materials"
                    onClick={() => setView("materials")}
                  />
                </div>
                <div className="col-lg-6">
                  <HubCard
                    variant="navy"
                    icon={<CloudUploadFill size={30} color="#fff" />}
                    title="Submit Your Answer"
                    
                    pill={`${mySubmissions.length} submitted`}
                    cta="Upload & track"
                    onClick={() => setView("submit")}
                  />
                </div>
              </div>
            </>
          ) : view === "materials" ? (
            /* ================= MATERIALS VIEW ================= */
            <>
              <BackBar title="My Class Tutes" />

              {/* ================= FILTERS ================= */}
              <div className="rounded-4 p-3 mb-4 d-flex flex-wrap align-items-center gap-2" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: "0 6px 18px rgba(0,24,69,.04)" }}>
                <div className="position-relative flex-grow-1" style={{ minWidth: 220 }}>
                  <Search className="position-absolute" size={14} style={{ top: "50%", left: 15, transform: "translateY(-50%)", color: t.textMuted }} />
                  <input
                    type="text"
                    className="form-control rounded-pill"
                    placeholder="Search material name..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{ ...fieldStyle, fontSize: 12.5, paddingLeft: 40 }}
                  />
                </div>
                <select className="form-select rounded-pill" style={{ ...fieldStyle, width: "auto", fontSize: 12.5 }} value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
                  <option value="">All subjects</option>
                  {subjects.map((s) => (<option key={s} value={s}>{s}</option>))}
                </select>
                <select className="form-select rounded-pill" style={{ ...fieldStyle, width: "auto", fontSize: 12.5 }} value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
                  <option value="">All classes</option>
                  {classes.map((c) => (<option key={c} value={c}>{c}</option>))}
                </select>
                <select className="form-select rounded-pill" style={{ ...fieldStyle, width: "auto", fontSize: 12.5 }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                  <option value="">All types</option>
                  <option value="PDF">PDF</option>
                </select>
              </div>

              {/* ================= MATERIALS, GROUPED BY COURSE ================= */}
              <SectionHead
                icon={<BookHalf size={18} />}
                tint={{ bg: "rgba(255,146,4,.14)", fg: COLORS.primary }}
                title="My Class Tutes"
                count={`${filteredMaterials.length} file${filteredMaterials.length !== 1 ? "s" : ""}`}
              />

              {groupedByCourse.length === 0 ? (
                <div className="text-center py-4 rounded-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}`, color: t.textFaint, fontSize: 13 }}>
                  No materials match your filters.
                </div>
              ) : (
                groupedByCourse.map(({ course, materials }) => (
                  <div className="mb-4" key={course._id}>
                    {/* course header */}
                    <div className="d-flex align-items-center gap-3 mb-3">
                      <div className="d-flex align-items-center justify-content-center fw-bold flex-shrink-0" style={{ width: 44, height: 44, borderRadius: 13, background: avatarFor(course.subject), color: "#fff", fontSize: 15 }}>
                        {initialsOf(course.teacherName)}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <h6 className="fw-bold mb-0" style={{ color: t.text, fontSize: 15.5 }}>{course.subject}</h6>
                        <small style={{ color: t.textMuted, fontWeight: 600 }}>{classLabel(course)} — {course.teacherName}</small>
                      </div>
                      <span className="ms-auto rounded-pill" style={{ background: "rgba(255,146,4,.12)", color: COLORS.primaryDark, fontSize: 11, fontWeight: 800, padding: "6px 14px" }}>
                        {materials.length} material{materials.length !== 1 ? "s" : ""}
                      </span>
                    </div>

                    {/* material cards */}
                    <div className="row g-3">
                      {materials.map((m) => (
                        <div className="col-md-6 col-xl-4" key={m._id}>
                          <div className="sm-card rounded-4 h-100 d-flex flex-column" style={{ background: t.surface, border: `1px solid ${t.border}`, padding: 20, boxShadow: "0 6px 20px rgba(0,24,69,.05)" }}>
                            <div className="d-flex align-items-start justify-content-between mb-3">
                              <div className="d-flex align-items-center justify-content-center rounded-3" style={{ width: 48, height: 48, background: "rgba(255,146,4,0.14)", color: COLORS.primary }}>
                                <FileEarmarkPdfFill size={22} />
                              </div>
                              <span className="rounded-pill fw-bold" style={{ fontSize: 10, letterSpacing: ".04em", color: COLORS.primaryDark, background: "rgba(255,146,4,.1)", padding: "5px 11px" }}>PDF</span>
                            </div>
                            <div className="fw-bold mb-3" style={{ fontSize: 14.5, color: t.text, lineHeight: 1.35 }}>{m.lessonTitle}</div>
                            <div className="d-flex flex-column gap-2 mb-3" style={{ fontSize: 11.5, color: t.textMuted, fontWeight: 500 }}>
                              <span className="d-flex align-items-center gap-2"><PersonFill size={11} /> {course.teacherName}</span>
                              <span className="d-flex align-items-center gap-2"><CalendarMonth size={11} /> {new Date(m.uploadedDate).toLocaleDateString()}</span>
                            </div>
                            <a
                              className="sm-btn fw-bold border-0 d-flex align-items-center justify-content-center gap-2 text-decoration-none mt-auto"
                              style={{ background: COLORS.navy, color: COLORS.white, fontSize: 12.5, padding: "11px", borderRadius: 12, boxShadow: "0 6px 14px rgba(0,24,69,.18)" }}
                              href={`${API_ORIGIN}/api/study-materials/${m._id}/download?studentId=${localStorage.getItem("userId")}`}
                            >
                              <Download size={13} /> Download
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}

            </>
          ) : (
            /* ================= SUBMIT WORK VIEW ================= */
            <>
              <BackBar title="Submit Your Answer" />

              <div className="rounded-4 p-4 mb-4 sm-card" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: "0 6px 20px rgba(0,24,69,.05)" }}>
                <div className="row g-4 align-items-stretch">
                  {/* left: selectors + submit */}
                  <div className="col-lg-6 d-flex flex-column">
                    <div className="row g-3">
                      <div className="col-sm-6">
                        <label className="fw-bold mb-2 d-block" style={{ fontSize: 12, color: t.text }}>Course</label>
                        <select
                          className="form-select rounded-3"
                          value={uploadCourseId}
                          onChange={(e) => { setUploadCourseId(e.target.value); setUploadMaterialId(""); }}
                          style={fieldStyle}
                        >
                          <option value="">Select a course…</option>
                          {/* The count tells the student up front which
                              classes they can actually submit for. A class
                              with nothing available is disabled and says
                              why, instead of silently leading to an empty
                              Material dropdown. */}
                          {enrolledCourses.map((c) => {
                            const count = (materialsByCourse[c._id] || []).length;
                            const reason = blockedCourses[c._id]
                              ? "payment expired"
                              : count === 0
                              ? "no materials"
                              : null;
                            return (
                              <option key={c._id} value={c._id} disabled={count === 0}>
                                {c.subject} – {classLabel(c)} {reason ? `— ${reason}` : `(${count})`}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                      <div className="col-sm-6">
                        <label className="fw-bold mb-2 d-block" style={{ fontSize: 12, color: t.text }}>Material</label>
                        <select
                          className="form-select rounded-3"
                          value={uploadMaterialId}
                          onChange={(e) => setUploadMaterialId(e.target.value)}
                          disabled={!uploadCourseId || materialsForUploadCourse.length === 0}
                          style={fieldStyle}
                        >
                          {/* The placeholder states WHY the list is empty —
                              no course picked, the course has no materials,
                              or its materials could not be loaded (expired
                              payment). An unexplained empty dropdown reads
                              as a broken page. */}
                          <option value="">{materialPlaceholder}</option>
                          {materialsForUploadCourse.map((m) => (
                            <option key={m._id} value={m._id}>{m.lessonTitle}</option>
                          ))}
                        </select>
                        {uploadCourseId && materialsForUploadCourse.length === 0 && (
                          <div style={{ fontSize: 11, color: COLORS.red, marginTop: 6, fontWeight: 600 }}>
                            {blockedCourses[uploadCourseId] ||
                              "This class has no study materials yet — choose another class."}
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={{ fontSize: 11.5, color: t.textFaint, marginTop: 12 }}>
                      Attach your answer as a single PDF. Maximum 25 MB.
                      {uploadFile && <span style={{ color: t.textMuted, fontWeight: 600 }}> · Selected: {uploadFile.name} ({bytesToSize(uploadFile.size)})</span>}
                    </div>

                    {uploadError && (
                      <div className="rounded-3 mt-3 d-flex align-items-center gap-2" style={{ background: "rgba(239,68,68,0.10)", color: COLORS.red, padding: "10px 14px", fontSize: 12.5, fontWeight: 600 }}>
                        <ExclamationTriangleFill size={13} /> {uploadError}
                      </div>
                    )}

                    <button
                      className="sm-btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2 mt-3"
                      style={{ background: `linear-gradient(135deg,${COLORS.primary},${COLORS.primaryDark})`, color: COLORS.white, fontSize: 13, padding: "11px 26px", boxShadow: "0 10px 22px rgba(255,146,4,.3)", alignSelf: "flex-start", marginTop: "auto" }}
                      onClick={handleSubmitWork}
                      disabled={uploading}
                    >
                      <CheckCircleFill size={15} />
                      {uploading ? "Uploading…" : "Upload Submission"}
                    </button>
                  </div>

                  {/* right: dropzone */}
                  <div className="col-lg-6">
                    <div
                      className="sm-drop d-flex flex-column align-items-center justify-content-center text-center h-100"
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={(e) => { e.preventDefault(); setDragOver(false); validateAndSetFile(e.dataTransfer.files?.[0]); }}
                      style={{
                        border: `2px dashed ${dragOver ? COLORS.primary : "rgba(255,146,4,.45)"}`,
                        borderRadius: 16,
                        background: dragOver ? "rgba(255,146,4,.1)" : "rgba(255,146,4,.05)",
                        padding: 26,
                        minHeight: 190,
                        cursor: "pointer",
                        gap: 10,
                      }}
                    >
                      <div className="d-flex align-items-center justify-content-center rounded-4" style={{ width: 52, height: 52, background: `linear-gradient(135deg,${COLORS.primary},${COLORS.primaryDark})`, boxShadow: "0 8px 18px rgba(255,146,4,.3)" }}>
                        <CloudUploadFill size={24} color="#fff" />
                      </div>
                      <div className="fw-bold" style={{ fontSize: 13.5, color: t.text }}>
                        {uploadFile ? uploadFile.name : "Drop your PDF here"}
                      </div>
                      <div style={{ fontSize: 11.5, color: t.textMuted }}>
                        {uploadFile ? bytesToSize(uploadFile.size) : "or click to browse — PDF only, up to 25 MB"}
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="application/pdf"
                        className="d-none"
                        onChange={(e) => validateAndSetFile(e.target.files?.[0])}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* ================= MY SUBMISSIONS ================= */}
              <SectionHead
                icon={<CheckCircleFill size={17} />}
                tint={{ bg: "rgba(16,185,129,.12)", fg: COLORS.green }}
                title="My Submissions"
                count={mySubmissions.length}
              />
              {mySubmissions.length === 0 ? (
                <div className="text-center py-4 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}`, color: t.textFaint, fontSize: 13 }}>You haven't submitted any handwritten work yet.</div>
              ) : (
                <div className="row g-3">
                  {mySubmissions.map((s) => (
                    <div className="col-md-6 col-xl-4" key={s._id}>
                      <div className="sm-card rounded-4 h-100 d-flex flex-column" style={{ background: t.surface, border: `1px solid ${t.border}`, borderLeft: `4px solid ${COLORS.green}`, padding: 20, boxShadow: "0 6px 20px rgba(0,24,69,.05)" }}>
                        <div className="d-flex align-items-center justify-content-between mb-3">
                          <div className="d-flex align-items-center justify-content-center rounded-3" style={{ width: 42, height: 42, background: "rgba(255,146,4,0.14)", color: COLORS.primary }}>
                            <FileEarmarkPdfFill size={19} />
                          </div>
                          <span className="rounded-pill fw-bold d-inline-flex align-items-center gap-1" style={{ background: "rgba(16,185,129,.12)", color: COLORS.green, fontSize: 10.5, padding: "5px 12px" }}>
                            <CheckCircleFill size={9} /> {s.status}
                          </span>
                        </div>
                        <div className="fw-bold mb-2" style={{ fontSize: 14, color: t.text, lineHeight: 1.35 }}>{s.materialTitle}</div>
                        <div className="d-flex flex-column gap-1 mb-3" style={{ fontSize: 11.5, color: t.textMuted }}>
                          <span>Class: <b style={{ color: t.text }}>{s.subject}</b></span>
                          <span>Uploaded: <b style={{ color: t.text }}>{new Date(s.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</b></span>
                          <span className="text-truncate">File: {s.fileName}</span>
                        </div>
                        <button
                          className="sm-btn fw-bold border-0 d-flex align-items-center justify-content-center gap-2 mt-auto"
                          style={{ background: COLORS.navy, color: COLORS.white, fontSize: 12, padding: "10px", borderRadius: 12 }}
                          onClick={() => downloadMySubmission(s)}
                        >
                          <Eye size={12} /> View Submission
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default StudentStudyMaterials;