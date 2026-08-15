import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import API, { API_ORIGIN, openProtectedFile } from "../services/api";

import StudentSidebar from "../components/StudentSlidebar";
import StudentTopBar from "../components/StudentTopBar";
import TeacherSidebar from "../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../components/Teacher/TeacherTopNavbar";
import AdminSidebar from "../components/admin/AdminSidebar";
import AdminTopNavbar from "../components/admin/AdminTopNavbar";

import {
  Search,
  BoxSeamFill,
  MortarboardFill,
  PersonFill,
  CheckCircleFill,
  Truck,
  HourglassSplit,
  XCircleFill,
  Printer,
  PlusLg,
  CheckLg,
  XLg,
} from "react-bootstrap-icons";

// Same four-color brand palette every other page in this project uses.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// The one delivery pipeline, shared by all three roles. "Pending" is the
// stored value for the initial requested state (backend/models/
// MaterialRequest.js) and is displayed as "Requested" — kept rather than
// renamed so no existing document needs migrating.
const STEPS = [
  { key: "Pending", label: "Requested", icon: HourglassSplit, color: "#f59e0b" },
  { key: "Approved", label: "Approved", icon: CheckCircleFill, color: "#0ea5e9" },
  { key: "In Transit", label: "In transit", icon: Truck, color: "#8b5cf6" },
  { key: "Delivered", label: "Delivered", icon: CheckCircleFill, color: "#10b981" },
];

const stepIndex = (status) => {
  const i = STEPS.findIndex((s) => s.key === status);
  return i === -1 ? 0 : i;
};

const MAX_COVER_BYTES = 5 * 1024 * 1024;
const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];

function OrderMaterial() {
  const navigate = useNavigate();
  const role = (localStorage.getItem("role") || "student").toLowerCase();
  const isStudent = role === "student";
  const isTeacher = role === "teacher";
  const isAdmin = role === "admin";
  const canUpload = isTeacher || isAdmin;

  const [darkMode, setDarkMode] = useState(false);
  const [student] = useState({ fullName: "", profileImage: "" });

  const [materials, setMaterials] = useState([]);
  const [orders, setOrders] = useState([]); // student: own requests; teacher: for own materials; admin: all
  const [submissions, setSubmissions] = useState([]); // answer PDFs, scoped by role
  const [courses, setCourses] = useState([]); // upload form (teacher/admin)
  const [detailMaterial, setDetailMaterial] = useState(null); // material shown in the details modal
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState(null);
  const [acting, setActing] = useState(null);
  const [brokenCovers, setBrokenCovers] = useState(() => new Set());

  // ---- upload form state (teacher/admin only) ----
  const [showForm, setShowForm] = useState(false);
  const [courseId, setCourseId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [coverImage, setCoverImage] = useState(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // ---- student answer-PDF submission (inside the details modal) ----
  const [answerFile, setAnswerFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Every role reads from the SAME endpoints — only the scope differs, which
  // the existing APIs already handle (student: own enrolled courses + own
  // requests; teacher: own courses + requests for their materials; admin:
  // everything). No new API was added for this page.
  const loadAll = async () => {
    setLoading(true);
    setAccessError(null);
    try {
      const email = localStorage.getItem("email");
      const userId = localStorage.getItem("userId");

      if (isStudent) {
        const enrollRes = await API.get(`/enrollments/${email}`, { skipPaymentRedirect: true });
        const enrolled = (Array.isArray(enrollRes.data) ? enrollRes.data : [])
          .filter((e) => e.courseId)
          .map((e) => e.courseId);

        const perCourse = await Promise.all(
          enrolled.map(async (c) => {
            try {
              const res = await API.get(`/study-materials/course/${c._id}`, {
                params: { studentId: userId },
                skipPaymentRedirect: true,
              });
              return (res.data?.data || [])
                .filter((m) => m.hasPrintedVersion)
                .map((m) => ({ ...m, teacherName: c.teacherName || "Teacher" }));
            } catch {
              return [];
            }
          })
        );
        setMaterials(perCourse.flat());

        const [reqRes, subsRes] = await Promise.all([
          API.get(`/material-requests/student/${userId}`, { skipPaymentRedirect: true }),
          API.get("/student-submissions/my", { skipPaymentRedirect: true }),
        ]);
        setOrders(reqRes.data?.data || []);
        setSubmissions(subsRes.data?.data || []);
      } else if (isTeacher) {
        const teacherRes = await API.get(`/teachers/email/${email}`);
        const teacherId = teacherRes.data._id;

        // The teacher-scoped submissions endpoint already derives the
        // teacherId from the JWT, so a teacher can only ever receive
        // submissions tied to their own classes.
        const [coursesRes, matsRes, reqRes, subsRes] = await Promise.all([
          API.get(`/courses/teacher/${teacherId}`),
          API.get(`/study-materials/teacher/${teacherId}`),
          API.get(`/material-requests/teacher/${teacherId}`),
          API.get("/student-submissions/teacher"),
        ]);

        const courseList = coursesRes.data?.data || coursesRes.data || [];
        setCourses(courseList);
        setMaterials((matsRes.data?.data || []).filter((m) => m.hasPrintedVersion));
        setOrders(reqRes.data?.data || []);
        setSubmissions(subsRes.data?.data || []);
      } else {
        const [coursesRes, matsRes, reqRes, subsRes] = await Promise.all([
          API.get("/courses"),
          API.get("/study-materials"),
          API.get("/material-requests"),
          API.get("/student-submissions"),
        ]);

        setCourses(coursesRes.data?.data || coursesRes.data || []);
        setMaterials((matsRes.data?.data || []).filter((m) => m.hasPrintedVersion));
        setOrders(reqRes.data?.data || []);
        setSubmissions(subsRes.data?.data || []);
      }
    } catch (err) {
      console.log(err);
      if (err.response?.status === 403) {
        setAccessError(err.response.data?.message || "Payment Expired");
      }
    } finally {
      setLoading(false);
    }
  };

  // ---- student action: place an order ----
  const requestMaterial = async (material) => {
    setActing(material._id);
    try {
      await API.post("/material-requests", {
        studyMaterialId: material._id,
        studentId: localStorage.getItem("userId"),
      });
      await loadAll();
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Could not place this request. Please try again.");
    } finally {
      setActing(null);
    }
  };

  // ---- admin actions: the whole delivery lifecycle ----
  const act = async (order, fn, failMessage) => {
    setActing(order._id);
    try {
      await fn();
      await loadAll();
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || failMessage);
    } finally {
      setActing(null);
    }
  };

  const approve = (order) =>
    act(order, () => API.put(`/material-requests/${order._id}/approve`, { reviewedBy: "admin" }), "Failed to approve this request.");

  const reject = (order) => {
    const reason = window.prompt("Reason for rejecting this request (optional):") || "";
    return act(
      order,
      () => API.put(`/material-requests/${order._id}/reject`, { reviewedBy: "admin", rejectionReason: reason }),
      "Failed to reject this request."
    );
  };

  // The backend enforces the same one-step-at-a-time rule, so these buttons
  // can only ever offer the transition that is actually legal next.
  const advance = (order, status) =>
    act(order, () => API.put(`/material-requests/${order._id}/status`, { status }), "Failed to update the delivery status.");

  // ---- teacher/admin action: add a printed material ----
  const validateCover = (f) => {
    setFormError("");
    if (!f) return;
    if (!COVER_TYPES.includes(f.type)) return setFormError("The image must be a JPG, PNG or WEBP file.");
    if (f.size > MAX_COVER_BYTES) return setFormError("That image is larger than the 5 MB limit.");
    setCoverImage(f);
  };

  const resetForm = () => {
    setCourseId("");
    setTitle("");
    setDescription("");
    setPrice("");
    setCoverImage(null);
    setFormError("");
    setShowForm(false);
  };

  // Opens a PDF for viewing rather than downloading it. Submission routes
  // need a Bearer token, so they go through openProtectedFile (which fetches
  // the bytes and opens them in a new tab); the material's own PDF is a
  // lenient route, so a plain link is enough.
  const viewSubmissionPdf = async (submission) => {
    try {
      await openProtectedFile(API, `/student-submissions/${submission._id}/view`, { download: false });
    } catch (err) {
      console.log(err);
      alert("Could not open this submission.");
    }
  };

  const materialPdfUrl = (material) =>
    isStudent
      ? `${API_ORIGIN}/api/study-materials/${material._id}/view?studentId=${localStorage.getItem("userId")}`
      : `${API_ORIGIN}/api/study-materials/${material._id}/view`;

  // Student submits their answer PDF for the material currently open in the
  // details modal. Reuses the existing POST /student-submissions endpoint
  // unchanged — studyMaterialId is what ties the answer to its parent
  // material, which is exactly what the teacher/admin view groups on.
  const submitAnswer = async (material) => {
    if (!answerFile) return setSubmitError("Choose a PDF file first.");
    if (answerFile.type !== "application/pdf") return setSubmitError("Please choose a PDF file.");

    const form = new FormData();
    form.append("courseId", material.courseId);
    form.append("studyMaterialId", material._id);
    form.append("pdf", answerFile);

    setSubmitting(true);
    setSubmitError("");
    try {
      await API.post("/student-submissions", form);
      setAnswerFile(null);
      await loadAll();
    } catch (err) {
      console.log(err);
      setSubmitError(err.response?.data?.message || "Could not submit your answer. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // Reuses the existing POST /study-materials endpoint with
  // hasPrintedVersion=true and no PDF — subject, grade and the owning teacher
  // are all derived server-side from the selected course, so the logged-in
  // teacher is associated automatically and nothing is typed twice.
  const addMaterial = async () => {
    if (!courseId) return setFormError("Choose the class this material belongs to.");
    if (!title.trim()) return setFormError("Enter a material name.");

    const course = courses.find((c) => c._id === courseId);
    const form = new FormData();
    form.append("courseId", courseId);
    form.append("teacherId", course?.teacherId || "");
    form.append("lessonTitle", title);
    form.append("description", description);
    form.append("hasPrintedVersion", "true");
    if (price) form.append("price", price);
    if (coverImage) form.append("coverImage", coverImage);

    setSaving(true);
    setFormError("");
    try {
      await API.post("/study-materials", form);
      resetForm();
      await loadAll();
    } catch (err) {
      console.log(err);
      setFormError(err.response?.data?.message || "Could not add this material. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // ---- theme tokens (identical set used across this project) ----
  const t = {
    page: darkMode ? COLORS.navy : COLORS.bg,
    surface: darkMode ? "rgba(255,255,255,0.06)" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.04)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "rgba(0,24,69,0.35)",
  };

  const primaryBtn = { background: COLORS.primary, color: COLORS.white, border: "none" };
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const field = {
    width: "100%",
    fontSize: 13.5,
    color: t.text,
    background: t.surfaceSoft,
    border: `1px solid ${t.border}`,
    borderRadius: 13,
    padding: "11px 14px",
    outline: "none",
  };

  const requestByMaterial = {};
  if (isStudent) {
    orders.forEach((r) => {
      const key = String(r.studyMaterialId?._id || r.studyMaterialId || "");
      if (key) requestByMaterial[key] = r;
    });
  }

  const q = search.toLowerCase();
  const visibleMaterials = materials.filter(
    (m) =>
      (m.lessonTitle || "").toLowerCase().includes(q) ||
      (m.subject || "").toLowerCase().includes(q) ||
      (m.teacherName || "").toLowerCase().includes(q)
  );

  // ---- shared pieces ----
  // These are plain functions returning JSX, NOT nested components. Defining
  // a component inside the render body gives it a new identity every render,
  // which makes React unmount and remount the whole subtree — that would
  // drop focus from the search box on every keystroke and reset the file
  // input in the modal. Calling them as functions inlines the JSX instead.
  const coverArt = (material, height = 150) => {
    const failed = brokenCovers.has(material._id);
    const initials = (material.subject || "Material")
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();

    if (failed || !material.coverImage) {
      return (
        <div
          className="d-flex flex-column align-items-center justify-content-center"
          style={{ height, background: `linear-gradient(135deg, ${COLORS.navy} 0%, #123a7a 100%)`, color: COLORS.white }}
        >
          <div className="fw-bold" style={{ fontSize: 30, letterSpacing: 1 }}>{initials}</div>
          <div style={{ fontSize: 11, opacity: 0.75 }}>{material.grade}</div>
        </div>
      );
    }

    // Served by the existing public /uploads static route — the same place
    // teacher profile photos come from. No Google Drive involved.
    return (
      <img
        src={`${API_ORIGIN}/uploads/${material.coverImage}`}
        alt={material.lessonTitle}
        style={{ height, width: "100%", objectFit: "cover" }}
        onError={() => setBrokenCovers((prev) => new Set(prev).add(material._id))}
      />
    );
  };

  // The four-node tracker. Evenly spaced because every node is an equal-width
  // flex column and the connecting line is a single absolutely-positioned bar
  // behind them, so the spacing can't drift as stages change.
  const tracker = (status) => {
    const current = stepIndex(status);
    return (
      <div className="d-flex align-items-start position-relative px-2 pt-2">
        <div
          className="position-absolute"
          style={{ top: 18, left: "12.5%", right: "12.5%", height: 3, background: t.border, borderRadius: 2 }}
        />
        <div
          className="position-absolute"
          style={{
            top: 18,
            left: "12.5%",
            width: current === 0 ? 0 : `${(current / (STEPS.length - 1)) * 75}%`,
            height: 3,
            background: COLORS.primary,
            borderRadius: 2,
            transition: "width .3s ease",
          }}
        />
        {STEPS.map((s, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <div key={s.key} className="text-center position-relative" style={{ flex: 1, zIndex: 1 }}>
              <div
                className="rounded-circle d-inline-flex align-items-center justify-content-center"
                style={{
                  width: 38,
                  height: 38,
                  background: done || active ? s.color : t.surfaceSoft,
                  color: done || active ? COLORS.white : t.textFaint,
                  border: active ? `3px solid ${COLORS.primary}` : `1px solid ${t.border}`,
                }}
              >
                {done ? <CheckLg size={16} /> : <s.icon size={15} />}
              </div>
              <div
                className="mt-2"
                style={{ fontSize: 11, fontWeight: active ? 700 : 500, color: active ? t.text : t.textMuted }}
              >
                {s.label}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const statusBadge = (status) => {
    const rejected = status === "Rejected";
    const tone = rejected ? { color: "#ef4444" } : STEPS[stepIndex(status)];
    const Icon = rejected ? XCircleFill : tone.icon;
    return (
      <span
        className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-2"
        style={{ background: `${tone.color}1f`, color: tone.color, fontSize: 11 }}
      >
        <Icon size={11} />
        {rejected ? "Rejected" : STEPS[stepIndex(status)].label}
      </span>
    );
  };

  // Material details + the answer PDFs submitted for THIS material.
  // Submissions are matched on studyMaterialId, so a material only ever
  // shows its own students' answers — never another material's. The role
  // scoping is already done by the endpoint each role loaded from (student:
  // own only, teacher: own classes only, admin: all).
  const detailsModal = (material) => {
    const mine = submissions.filter(
      (s) => String(s.studyMaterialId?._id || s.studyMaterialId || "") === String(material._id)
    );

    return (
      <div
        className="position-fixed d-flex align-items-center justify-content-center"
        style={{ inset: 0, background: "rgba(0,24,69,0.55)", zIndex: 1055, padding: 20 }}
        onClick={() => setDetailMaterial(null)}
      >
        <div
          className="rounded-4 overflow-auto"
          style={{ background: t.surface, border: `1px solid ${t.border}`, maxWidth: 720, width: "100%", maxHeight: "90vh" }}
          onClick={(e) => e.stopPropagation()}
        >
          {coverArt(material, 170)}

          <div className="p-4">
            <div className="d-flex align-items-start justify-content-between gap-3 mb-3">
              <div>
                <h5 className="fw-bold mb-1" style={{ fontSize: 18, color: t.text }}>{material.lessonTitle}</h5>
                <div className="d-flex flex-wrap gap-3" style={{ fontSize: 12, color: t.textMuted }}>
                  <span>{material.subject}</span>
                  <span>{material.grade}{material.classType ? ` · ${material.classType}` : ""}</span>
                  {material.teacherName && <span>{material.teacherName}</span>}
                </div>
              </div>
              <button className="btn btn-sm rounded-pill fw-bold px-3" style={{ ...ghostBtn, fontSize: 12 }} onClick={() => setDetailMaterial(null)}>
                <XLg size={12} />
              </button>
            </div>

            {material.price > 0 && (
              <div className="fw-bold mb-3" style={{ fontSize: 15, color: COLORS.primary }}>
                Rs. {material.price.toLocaleString()}
              </div>
            )}

            {material.description && (
              <p style={{ fontSize: 13, color: t.textMuted }} className="mb-3">{material.description}</p>
            )}

            {/* The material's own PDF, when it has one. Printed-only
                materials have none, so this is conditional. Opens for
                viewing in a new tab — never auto-downloads. */}
            {material.driveFileId || material.pdfUrl ? (
              <a
                className="btn rounded-pill fw-bold px-4 d-inline-flex align-items-center gap-2 mb-4"
                style={{ ...ghostBtn, fontSize: 12.5 }}
                href={materialPdfUrl(material)}
                target="_blank"
                rel="noreferrer"
              >
                <Printer size={13} /> View material PDF
              </a>
            ) : (
              <div className="mb-4" style={{ fontSize: 12, color: t.textFaint }}>
                This is a printed-only material — no digital PDF.
              </div>
            )}

            <hr style={{ borderColor: t.border }} />

            {/* ---- student answer PDFs for THIS material ---- */}
            <h6 className="fw-bold mb-3" style={{ fontSize: 14, color: t.text }}>
              {isStudent ? "Your submissions" : "Student submissions"}
              <span style={{ fontWeight: 400, color: t.textMuted, fontSize: 12 }}> · {mine.length}</span>
            </h6>

            {mine.length === 0 ? (
              <div className="text-center py-4 rounded-3 mb-3" style={{ background: t.surfaceSoft, fontSize: 12.5, color: t.textMuted }}>
                No answer PDFs submitted for this material yet.
              </div>
            ) : (
              <div className="d-flex flex-column gap-2 mb-3">
                {mine.map((s) => (
                  <div
                    key={s._id}
                    className="rounded-3 p-3 d-flex flex-wrap align-items-center justify-content-between gap-2"
                    style={{ background: t.surfaceSoft }}
                  >
                    <div>
                      <div className="fw-bold" style={{ fontSize: 13, color: t.text }}>
                        {s.studentName || "Student"}
                      </div>
                      <div style={{ fontSize: 11.5, color: t.textMuted }}>
                        {s.fileName || s.originalFileName || "submission.pdf"}
                        {" · "}
                        {new Date(s.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <button
                      className="btn btn-sm rounded-pill fw-bold px-3 d-flex align-items-center gap-2"
                      style={{ ...ghostBtn, fontSize: 11.5 }}
                      onClick={() => viewSubmissionPdf(s)}
                    >
                      <Printer size={12} /> View PDF
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* ---- student uploads their answer for this material ---- */}
            {isStudent && (
              <div className="rounded-3 p-3" style={{ background: t.surfaceSoft }}>
                <div className="fw-bold mb-2" style={{ fontSize: 12.5, color: t.text }}>Submit your answer PDF</div>
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => {
                      setSubmitError("");
                      setAnswerFile(e.target.files?.[0] || null);
                    }}
                    style={{ fontSize: 12.5, color: t.text }}
                  />
                  <button
                    className="btn btn-sm rounded-pill fw-bold px-4"
                    style={{ ...primaryBtn, fontSize: 12.5 }}
                    disabled={submitting}
                    onClick={() => submitAnswer(material)}
                  >
                    {submitting ? "Submitting…" : "Submit"}
                  </button>
                </div>
                {submitError && (
                  <div className="rounded-3 mt-2 px-3 py-2" style={{ background: "#ef44441a", color: "#ef4444", fontSize: 12 }}>
                    {submitError}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const pageTitle = "Order Material";
  const pageSubtitle = isStudent
    ? "Browse and request printed copies of your lesson materials"
    : isTeacher
    ? "Add printed materials and follow requests from your students"
    : "Add printed materials and manage every delivery";

  // The page content, built once and then dropped into whichever role's
  // layout applies below. Deliberately a plain JSX value rather than a
  // <Shell> wrapper component — see the note on the render helpers above.
  const body = (
    <>
      {accessError ? (
        <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
          <XCircleFill size={38} color="#ef4444" className="mb-3" />
          <h6 className="fw-bold mb-1" style={{ color: t.text }}>{accessError}</h6>
          <small style={{ color: t.textMuted }}>Renew your monthly payment to order printed materials.</small>
        </div>
      ) : (
        <>
          {/* ================= TOOLBAR ================= */}
          <div className="d-flex flex-wrap align-items-center gap-2 mb-4">
            <div className="position-relative flex-grow-1" style={{ maxWidth: 380 }}>
              <Search size={14} style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: t.textFaint }} />
              <input
                className="form-control rounded-pill ps-5"
                placeholder="Search by material, subject or teacher"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}`, fontSize: 13 }}
              />
            </div>

            {canUpload && (
              <button
                className="btn rounded-pill fw-bold px-4 d-flex align-items-center gap-2"
                style={{ ...primaryBtn, fontSize: 13 }}
                onClick={() => setShowForm((v) => !v)}
              >
                <PlusLg size={14} />
                {showForm ? "Close" : "Add printed material"}
              </button>
            )}

            {isStudent && (
              <button
                className="btn rounded-pill fw-bold px-3 ms-auto d-flex align-items-center gap-2"
                style={{ ...ghostBtn, fontSize: 12 }}
                onClick={() => navigate("/material-tracking")}
              >
                <Truck size={13} /> My orders
              </button>
            )}
          </div>

          {/* ================= ADD MATERIAL (teacher / admin) ================= */}
          {canUpload && showForm && (
            <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <h6 className="fw-bold mb-3" style={{ fontSize: 15, color: t.text }}>Add a printed material</h6>

              <div className="row g-3">
                <div className="col-md-6">
                  <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Class</label>
                  <select style={field} value={courseId} onChange={(e) => setCourseId(e.target.value)}>
                    <option value="">Select a class…</option>
                    {courses.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.subject} — {c.grade}
                        {c.classType ? ` (${c.classType})` : ""}
                      </option>
                    ))}
                  </select>
                  <small style={{ fontSize: 11, color: t.textMuted }}>
                    Subject, grade and teacher are taken from the class.
                  </small>
                </div>

                <div className="col-md-6">
                  <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Material name</label>
                  <input style={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Optics workbook" />
                </div>

                <div className="col-md-6">
                  <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>
                    Price (Rs.) <span style={{ fontWeight: 400, color: t.textMuted }}>— optional</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    style={field}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="e.g. 500"
                  />
                </div>

                <div className="col-12">
                  <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Description</label>
                  <textarea rows={2} style={{ ...field, resize: "vertical" }} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What is included in this printed material?" />
                </div>

                <div className="col-12">
                  <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>
                    Material image <span style={{ fontWeight: 400, color: t.textMuted }}>— optional</span>
                  </label>
                  <div className="d-flex align-items-center gap-3 flex-wrap">
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => validateCover(e.target.files?.[0])} style={{ fontSize: 12.5, color: t.text }} />
                    {coverImage && (
                      <>
                        <img src={URL.createObjectURL(coverImage)} alt="Preview" style={{ height: 46, width: 70, objectFit: "cover", borderRadius: 8, border: `1px solid ${t.border}` }} />
                        <button className="btn btn-sm rounded-pill fw-bold px-3" style={{ ...ghostBtn, fontSize: 12 }} onClick={() => setCoverImage(null)}>
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {formError && (
                <div className="rounded-3 mt-3 px-3 py-2" style={{ background: "#ef44441a", color: "#ef4444", fontSize: 12.5 }}>
                  {formError}
                </div>
              )}

              <div className="d-flex gap-2 mt-3">
                <button className="btn rounded-pill fw-bold px-4" style={{ ...primaryBtn, fontSize: 13 }} disabled={saving} onClick={addMaterial}>
                  {saving ? "Adding…" : "Add printed material"}
                </button>
                <button className="btn rounded-pill fw-bold px-4" style={{ ...ghostBtn, fontSize: 13 }} onClick={resetForm}>
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* ================= MATERIALS ================= */}
          <h6 className="fw-bold mb-3" style={{ fontSize: 14, color: t.text }}>
            {isStudent ? "Available printed materials" : isTeacher ? "Your printed materials" : "All printed materials"}
          </h6>

          {loading ? (
            <div className="text-center py-5" style={{ color: t.textMuted }}>Loading…</div>
          ) : visibleMaterials.length === 0 ? (
            <div className="text-center py-5 rounded-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <BoxSeamFill size={38} color={t.textFaint} className="mb-3" />
              <h6 className="fw-bold mb-1" style={{ color: t.text }}>No printed materials yet</h6>
              <small style={{ color: t.textMuted }}>
                {canUpload ? 'Use "Add printed material" above to create one.' : "Printed copies appear here once a teacher adds one."}
              </small>
            </div>
          ) : (
            <div className="row g-4 mb-4">
              {visibleMaterials.map((m) => {
                const existing = requestByMaterial[String(m._id)];
                const canReorder = existing?.status === "Rejected";

                return (
                  <div className="col-md-6 col-xl-4" key={m._id}>
                    <div className="rounded-4 h-100 d-flex flex-column overflow-hidden" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                      {coverArt(m)}

                      <div className="p-4 d-flex flex-column flex-grow-1">
                        <div className="d-flex align-items-start justify-content-between gap-2 mb-2">
                          <h6 className="fw-bold mb-0" style={{ fontSize: 14.5, color: t.text }}>{m.lessonTitle}</h6>
                          <span className="rounded-pill px-2 py-1 fw-bold flex-shrink-0" style={{ background: `${COLORS.primary}1f`, color: COLORS.primary, fontSize: 10 }}>
                            {m.subject}
                          </span>
                        </div>

                        <div className="d-flex flex-wrap gap-3 mb-2" style={{ fontSize: 11.5, color: t.textMuted }}>
                          {m.teacherName && (
                            <span className="d-flex align-items-center gap-1"><PersonFill size={12} /> {m.teacherName}</span>
                          )}
                          <span className="d-flex align-items-center gap-1">
                            <MortarboardFill size={12} /> {m.grade}{m.classType ? ` · ${m.classType}` : ""}
                          </span>
                        </div>

                        {m.price > 0 && (
                          <div className="fw-bold mb-2" style={{ fontSize: 13, color: COLORS.primary }}>
                            Rs. {m.price.toLocaleString()}
                          </div>
                        )}

                        {m.description ? (
                          <p style={{ fontSize: 12, color: t.textFaint }} className="mb-3">
                            {m.description.length > 110 ? `${m.description.slice(0, 110)}…` : m.description}
                          </p>
                        ) : null}

                        {/* The card stays deliberately light — no student
                            submissions here. Everything else lives behind
                            "View details". Only a student can order;
                            teachers and admins manage the catalogue. */}
                        <div className="mt-auto pt-2 d-flex flex-column gap-2">
                          {isStudent && (
                            existing && !canReorder ? (
                              <div className="d-flex align-items-center justify-content-between gap-2">
                                {statusBadge(existing.status)}
                                <button className="btn btn-sm rounded-pill fw-bold px-3" style={{ ...ghostBtn, fontSize: 11.5 }} onClick={() => navigate("/material-tracking")}>
                                  Track
                                </button>
                              </div>
                            ) : (
                              <button
                                className="btn rounded-pill fw-bold w-100 d-flex align-items-center justify-content-center gap-2"
                                style={{ ...primaryBtn, fontSize: 13 }}
                                disabled={acting === m._id}
                                onClick={() => requestMaterial(m)}
                              >
                                <Printer size={14} />
                                {acting === m._id ? "Sending request…" : canReorder ? "Request again" : "Request printed copy"}
                              </button>
                            )
                          )}

                          <button
                            className="btn rounded-pill fw-bold w-100"
                            style={{ ...(isStudent ? ghostBtn : primaryBtn), fontSize: 12.5 }}
                            onClick={() => {
                              setDetailMaterial(m);
                              setAnswerFile(null);
                              setSubmitError("");
                            }}
                          >
                            View details
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ================= REQUESTS (teacher: read-only, admin: actions) ================= */}
          {!isStudent && (
            <>
              <h6 className="fw-bold mb-3 mt-4" style={{ fontSize: 14, color: t.text }}>
                {isTeacher ? "Requests for your materials" : "All material requests"}
              </h6>

              {orders.length === 0 ? (
                <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <Truck size={34} color={t.textFaint} className="mb-3" />
                  <small style={{ color: t.textMuted }}>No requests yet.</small>
                </div>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {orders.map((o) => (
                    <div key={o._id} className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                      <div className="d-flex flex-wrap align-items-start justify-content-between gap-3 mb-3">
                        <div>
                          <div className="fw-bold mb-1" style={{ fontSize: 14, color: t.text }}>{o.lessonTitle}</div>
                          <div className="d-flex flex-wrap gap-3" style={{ fontSize: 11.5, color: t.textMuted }}>
                            <span className="d-flex align-items-center gap-1"><PersonFill size={12} /> {o.studentName}</span>
                            <span className="d-flex align-items-center gap-1"><MortarboardFill size={12} /> {o.subject} · {o.grade}</span>
                            <span>Requested {new Date(o.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                        {statusBadge(o.status)}
                      </div>

                      {o.status === "Rejected" ? (
                        <div className="rounded-3 d-flex align-items-center gap-2" style={{ background: "#ef44441a", padding: "12px 16px" }}>
                          <XCircleFill size={16} color="#ef4444" />
                          <span style={{ fontSize: 12.5, color: "#ef4444", fontWeight: 600 }}>
                            {o.rejectionReason || "This request was rejected."}
                          </span>
                        </div>
                      ) : (
                        tracker(o.status)
                      )}

                      {/* Only the admin drives the lifecycle. Each button
                          offers exactly the one transition the backend will
                          accept next: Pending -> Approved/Rejected,
                          Approved -> In Transit, In Transit -> Delivered. */}
                      {isAdmin && o.status !== "Rejected" && o.status !== "Delivered" && (
                        <div className="d-flex flex-wrap gap-2 mt-3">
                          {o.status === "Pending" && (
                            <>
                              <button className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2" disabled={acting === o._id} onClick={() => approve(o)} style={{ background: "#10b9811f", color: "#10b981", fontSize: 12.5, padding: "8px 18px" }}>
                                <CheckLg size={13} /> Approve
                              </button>
                              <button className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2" disabled={acting === o._id} onClick={() => reject(o)} style={{ background: "#ef44441f", color: "#ef4444", fontSize: 12.5, padding: "8px 18px" }}>
                                <XLg size={13} /> Reject
                              </button>
                            </>
                          )}
                          {o.status === "Approved" && (
                            <button className="btn rounded-pill fw-bold d-flex align-items-center gap-2" disabled={acting === o._id} onClick={() => advance(o, "In Transit")} style={{ ...primaryBtn, fontSize: 12.5, padding: "8px 18px" }}>
                              <Truck size={13} /> Mark as In Transit
                            </button>
                          )}
                          {o.status === "In Transit" && (
                            <button className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2" disabled={acting === o._id} onClick={() => advance(o, "Delivered")} style={{ background: "#10b9811f", color: "#10b981", fontSize: 12.5, padding: "8px 18px" }}>
                              <CheckCircleFill size={13} /> Mark as Delivered
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {detailMaterial && detailsModal(detailMaterial)}
    </>
  );

  // ---- role-specific layout, so one page serves all three sidebars ----
  if (isStudent) {
    return (
      <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
        <StudentSidebar />
        <div className="flex-grow-1" style={{ background: t.page, minHeight: "100vh", overflowY: "auto", height: "100vh" }}>
          <div className="px-5">
            <StudentTopBar darkMode={darkMode} student={student} title={pageTitle} subtitle={pageSubtitle} />
          </div>
          <div className="container-fluid px-5 pt-4 pb-5">{body}</div>
        </div>
      </div>
    );
  }

  if (isTeacher) {
    return (
      <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
        <TeacherSidebar />
        <div className="flex-grow-1" style={{ background: t.page, minHeight: "100vh", overflowY: "auto", height: "100vh" }}>
          <TeacherTopNavbar title={pageTitle} subtitle={pageSubtitle} />
          <div className="container-fluid p-4">{body}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />
        <div className="col-lg-9 col-xl-10" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title={pageTitle} subtitle={pageSubtitle} />
          <div className="container-fluid p-4">{body}</div>
        </div>
      </div>
    </div>
  );
}

export default OrderMaterial;
