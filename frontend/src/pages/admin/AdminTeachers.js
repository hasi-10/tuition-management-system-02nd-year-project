import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";

import {
  Search,
  PlusCircleFill,
  EyeFill,
  PencilSquare,
  TrashFill,
  PersonFill,
  BookFill,
  TelephoneFill,
  EnvelopeFill,
  GeoAltFill,
  CalendarFill,
  CreditCard2FrontFill,
  XLg,
} from "react-bootstrap-icons";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import AdminEditTeacherModal from "../../components/admin/AdminEditTeacherModal";
import { getALBatchLabels, isALBatch, batchYearOf, formatGradeLabel } from "../../utils/classLevels";

import maleTeacher from "../../assets/maleTeacher.png";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single headline stat (Total teachers) and
// the "Add teacher" button. Navy is the real second accent — avatar
// border, subject/grade badges, action buttons — no bootstrap
// blue/green/amber/red, and no black.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function AdminTeachers() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [search, setSearch] = useState("");
  const [teachers, setTeachers] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState("All Subjects");
  const [selectedGrade, setSelectedGrade] = useState("All Grades");
  const [viewingTeacher, setViewingTeacher] = useState(null);
  const [editingTeacherId, setEditingTeacherId] = useState(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadTeachers();
  }, []);

  const loadTeachers = async () => {
    try {
      const res = await axios.get("http://localhost:5000/api/teachers");
      console.log("Teachers:", res.data);
      console.log("First Teacher:", res.data[0]);
      setTeachers(res.data);
    } catch (err) {
      console.log(err);
    }
  };

  // Get unique subjects for filter
  const subjects = ["All Subjects", ...new Set(teachers.map((t) => t.subject).filter(Boolean))];
  const grades = ["All Grades", "6", "7", "8", "9", "10", "11", ...getALBatchLabels()];

  // one badge per O/L grade, plus one badge per (batch, class type) pair for A/L
  const teacherGradeBadges = (teacher) => {
    const olBadges = (teacher.grades || []).map((g) => formatGradeLabel(g));
    const alBadges = (teacher.alBatches || []).flatMap((b) =>
      (b.classTypes || []).map((ct) => `${b.batchYear} A/L Batch – ${ct}`)
    );
    return [...olBadges, ...alBadges];
  };

  // a teacher "has" a grade/batch value either via the O/L grades[] array or,
  // for A/L batches, the alBatches[] list (batches are no longer stored in grades[])
  const teacherHasGrade = (teacher, gradeValue) => {
    if (isALBatch(gradeValue)) {
      const year = batchYearOf(gradeValue);
      return (teacher.alBatches || []).some((b) => b.batchYear === year);
    }
    return teacher.grades && teacher.grades.includes(gradeValue);
  };

  const filteredTeachers = teachers.filter((teacher) => {
    const searchTerm = search.toLowerCase();
    const matchesSearch =
      (teacher.name || "").toLowerCase().includes(searchTerm) ||
      (teacher.subject || "").toLowerCase().includes(searchTerm);

    const matchesSubject = selectedSubject === "All Subjects" || teacher.subject === selectedSubject;
    const matchesGrade = selectedGrade === "All Grades" || teacherHasGrade(teacher, selectedGrade);

    return matchesSearch && matchesSubject && matchesGrade;
  });

  // Calculate stats
  const totalTeachers = teachers.length;
  const activeTeachers = teachers.filter((t) => t.status === "Active").length;
  const uniqueSubjects = new Set(teachers.map((t) => t.subject).filter(Boolean)).size;

  const handleDelete = async (teacher) => {
    if (!window.confirm(`Delete ${teacher.name}?`)) return;
    try {
      await axios.delete(`http://localhost:5000/api/teachers/${teacher._id}`);
      alert("Teacher deleted successfully!");
      loadTeachers();
    } catch (err) {
      console.log(err);
      alert("Failed to delete teacher.");
    }
  };

  // ---- theme tokens (derived only from navy / orange / white / bg) ----
  const t = {
    page: darkMode ? COLORS.navy : COLORS.bg,
    surface: darkMode ? "rgba(255,255,255,0.06)" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.04)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "rgba(0,24,69,0.35)",
  };

  const fieldStyle = {
    background: t.surfaceSoft,
    color: t.text,
    border: `1px solid ${t.border}`,
  };

  const primaryBtn = {
    background: COLORS.primary,
    color: COLORS.white,
    border: "none",
    boxShadow: "0 6px 16px rgba(255,146,4,0.30)",
  };

  // only Delete needs to stand out as destructive — View/Edit stay neutral
  const viewPillBtn = { background: "#0ea5e91f", color: "#0ea5e9", border: "none" };
  const editPillBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const deletePillBtn = { background: "#ef44441f", color: "#ef4444", border: "none" };

  const StatCard = ({ icon: Icon, title, value, highlight }) => (
    <div
      className="rounded-4 h-100 p-4"
      style={{
        background: highlight ? COLORS.primary : t.surface,
        border: highlight ? "none" : `1px solid ${t.border}`,
      }}
    >
      <div className="d-flex align-items-center gap-3">
        <div
          className="rounded-circle d-flex justify-content-center align-items-center flex-shrink-0"
          style={{
            width: "48px",
            height: "48px",
            background: highlight ? "rgba(255,255,255,0.20)" : t.surfaceSoft,
          }}
        >
          <Icon size={20} color={highlight ? COLORS.white : COLORS.navy} />
        </div>
        <div>
          <div
            style={{
              fontSize: "12px",
              fontWeight: 600,
              color: highlight ? "rgba(255,255,255,0.85)" : t.textMuted,
            }}
            className="mb-1"
          >
            {title}
          </div>
          <h4 className="fw-bold mb-0" style={{ color: highlight ? COLORS.white : t.text }}>
            {value}
          </h4>
        </div>
      </div>
    </div>
  );

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div
          className="col-lg-9 col-xl-10"
          style={{ background: t.page, height: "100vh", overflowY: "auto" }}
        >
          <AdminTopNavbar title="Manage teachers" subtitle="Manage all teacher accounts" />

          <div className="container-fluid p-4">
            {/* ================= STATISTICS CARDS ================= */}
            <div className="row g-3 mb-4">
              <div className="col-md-6 col-xl-4">
                <StatCard icon={PersonFill} title="Total teachers" value={totalTeachers} highlight />
              </div>
              <div className="col-md-6 col-xl-4">
                <StatCard icon={PersonFill} title="Active" value={activeTeachers} />
              </div>
              <div className="col-md-6 col-xl-4">
                <StatCard icon={BookFill} title="Subjects covered" value={uniqueSubjects} />
              </div>
            </div>

            {/* ================= SEARCH & FILTERS ================= */}
            <div className="row g-3 mb-4 align-items-center">
              <div className="col-lg-5">
                <div className="position-relative">
                  <Search
                    className="position-absolute"
                    size={15}
                    style={{ top: "50%", left: "18px", transform: "translateY(-50%)", color: t.textMuted }}
                  />
                  <input
                    type="text"
                    className="form-control rounded-pill ps-5 py-2"
                    placeholder="Search by teacher name or subject..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{ ...fieldStyle, fontSize: "13.5px" }}
                  />
                </div>
              </div>

              <div className="col-lg-3">
                <select
                  className="form-select rounded-pill py-2"
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  style={{ ...fieldStyle, fontSize: "13.5px", cursor: "pointer" }}
                >
                  {subjects.map((subject) => (
                    <option key={subject} value={subject}>
                      {subject}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-lg-2">
                <select
                  className="form-select rounded-pill py-2"
                  value={selectedGrade}
                  onChange={(e) => setSelectedGrade(e.target.value)}
                  style={{ ...fieldStyle, fontSize: "13.5px", cursor: "pointer" }}
                >
                  {grades.map((grade) => (
                    <option key={grade} value={grade}>
                      {grade === "All Grades" || isALBatch(grade) ? grade : `Grade ${grade}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-lg-2">
                <button
                  className="btn rounded-pill fw-bold border-0 d-flex align-items-center justify-content-center gap-2 w-100 py-2"
                  style={{ ...primaryBtn, fontSize: "13.5px" }}
                  onClick={() => navigate("/admin-add-teacher")}
                >
                  <PlusCircleFill size={16} />
                  Add teacher
                </button>
              </div>
            </div>

            {/* ================= TEACHERS GRID ================= */}
            <div className="row g-4">
              {filteredTeachers.length === 0 ? (
                <div className="col-12">
                  <div
                    className="text-center py-5 rounded-4"
                    style={{ background: t.surface, border: `1px solid ${t.border}` }}
                  >
                    <PersonFill size={40} color={t.textFaint} className="mb-3" />
                    <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                      No teachers found
                    </h6>
                    <small style={{ color: t.textMuted }}>Try adjusting your search or filters.</small>
                  </div>
                </div>
              ) : (
                filteredTeachers.map((teacher, index) => {
                  const teacherId = `TCH-${String(index + 1).padStart(2, "0")}`;

                  return (
                    <div className="col-lg-6 col-xl-4" key={teacher._id}>
                      <div
                        className="rounded-4 h-100 p-4"
                        style={{ background: t.surface, border: `1px solid ${t.border}` }}
                      >
                        {/* Header with avatar and name */}
                        <div className="d-flex align-items-start gap-3 mb-3">
                          <img
                            src={
                              teacher.profileImage
                                ? `http://localhost:5000/uploads/${teacher.profileImage}`
                                : maleTeacher
                            }
                            alt={teacher.name}
                            className="rounded-circle"
                            width="52"
                            height="52"
                            style={{
                              objectFit: "cover",
                              border: `2px solid ${COLORS.navy}`,
                              flexShrink: 0,
                            }}
                          />
                          <div className="flex-grow-1" style={{ minWidth: 0 }}>
                            <h6
                              className="fw-bold mb-0 text-truncate"
                              style={{ fontSize: "15px", color: t.text }}
                            >
                              {teacher.name || "Unnamed teacher"}
                            </h6>
                            <small style={{ fontSize: "11px", color: t.textFaint }}>
                              Teacher ID: {teacherId}
                            </small>
                          </div>
                        </div>

                        {/* Subject & grades */}
                        <div className="mb-3 d-flex flex-wrap gap-1">
                          {teacher.subject ? (
                            <span
                              className="rounded-pill px-3 py-1 fw-bold"
                              style={{ background: "#0ea5e91f", color: "#0ea5e9", fontSize: "11px" }}
                            >
                              {teacher.subject}
                            </span>
                          ) : (
                            <span
                              className="rounded-pill px-3 py-1 fw-bold"
                              style={{ background: t.surfaceSoft, color: t.textMuted, fontSize: "11px" }}
                            >
                              Not assigned
                            </span>
                          )}

                          {teacherGradeBadges(teacher).length > 0 ? (
                            teacherGradeBadges(teacher).map((badge) => (
                              <span
                                key={badge}
                                className="rounded-pill px-3 py-1 fw-bold"
                                style={{ background: "#0ea5e91f", color: "#0ea5e9", fontSize: "11px" }}
                              >
                                {badge}
                              </span>
                            ))
                          ) : (
                            <span
                              className="rounded-pill px-3 py-1 fw-bold"
                              style={{ background: t.surfaceSoft, color: t.textFaint, fontSize: "11px" }}
                            >
                              No grades assigned
                            </span>
                          )}
                        </div>

                        {/* Phone */}
                        <div className="d-flex align-items-center gap-2 mb-3">
                          <TelephoneFill size={12} color={t.textMuted} />
                          <span style={{ fontSize: "13px", color: t.textMuted }}>
                            {teacher.phone || "No phone"}
                          </span>
                        </div>

                        {/* Action buttons */}
                        <div
                          className="d-flex gap-2 pt-3"
                          style={{ borderTop: `1px solid ${t.border}` }}
                        >
                          <button
                            className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-1 flex-grow-1 justify-content-center action-pill-btn"
                            style={{ ...viewPillBtn, fontSize: "12px", padding: "7px 10px" }}
                            onClick={() => setViewingTeacher(teacher)}
                          >
                            <EyeFill size={12} />
                            View
                          </button>
                          <button
                            className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-1 flex-grow-1 justify-content-center action-pill-btn"
                            style={{ ...editPillBtn, fontSize: "12px", padding: "7px 10px" }}
                            onClick={() => setEditingTeacherId(teacher._id)}
                          >
                            <PencilSquare size={12} />
                            Edit
                          </button>
                          <button
                            className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-1 flex-grow-1 justify-content-center action-pill-btn"
                            style={{ ...deletePillBtn, fontSize: "12px", padding: "7px 10px" }}
                            onClick={() => handleDelete(teacher)}
                          >
                            <TrashFill size={12} />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ================= TEACHER DETAILS MODAL ================= */}
      {viewingTeacher && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setViewingTeacher(null);
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1050,
            background: "rgba(0,24,69,0.35)",
            backdropFilter: "blur(2px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            className="rounded-4"
            style={{
              background: t.surface,
              width: "100%",
              maxWidth: "560px",
              maxHeight: "88vh",
              overflowY: "auto",
              boxShadow: "0 20px 50px rgba(0,24,69,0.25)",
            }}
          >
            <div
              className="d-flex justify-content-between align-items-center px-4 py-3"
              style={{ borderBottom: `1px solid ${t.border}`, position: "sticky", top: 0, background: t.surface, zIndex: 1 }}
            >
              <h6 className="fw-bold mb-0" style={{ color: t.text }}>
                Teacher details
              </h6>
              <button
                onClick={() => setViewingTeacher(null)}
                className="d-flex align-items-center justify-content-center border-0"
                style={{ width: "30px", height: "30px", borderRadius: "50%", background: t.surfaceSoft, color: t.text }}
              >
                <XLg size={13} />
              </button>
            </div>

            <div className="p-4">
              {/* ---- Profile header ---- */}
              <div className="text-center mb-4">
                <img
                  src={
                    viewingTeacher.profileImage
                      ? `http://localhost:5000/uploads/${viewingTeacher.profileImage}`
                      : maleTeacher
                  }
                  alt={viewingTeacher.name}
                  className="rounded-circle mb-3"
                  width="96"
                  height="96"
                  style={{ objectFit: "cover", border: `3px solid ${COLORS.primary}` }}
                />
                <h5 className="fw-bold mb-1" style={{ color: t.text }}>
                  {viewingTeacher.name || "Unnamed teacher"}
                </h5>
                <div className="mb-2" style={{ fontSize: "13.5px", color: t.textMuted }}>
                  {viewingTeacher.subject ? `${viewingTeacher.subject} Teacher` : "No subject assigned"}
                </div>
                <div className="d-flex justify-content-center flex-wrap gap-3">
                  <div className="d-flex align-items-center gap-2" style={{ fontSize: "12.5px", color: t.textMuted }}>
                    <EnvelopeFill size={13} color="#0ea5e9" />
                    {viewingTeacher.email || "—"}
                  </div>
                  <div className="d-flex align-items-center gap-2" style={{ fontSize: "12.5px", color: t.textMuted }}>
                    <TelephoneFill size={13} color="#0ea5e9" />
                    {viewingTeacher.phone || "—"}
                  </div>
                </div>
              </div>

              {/* ---- Personal information ---- */}
              <div className="rounded-4 p-4 mb-3" style={{ background: t.surfaceSoft }}>
                <h6 className="fw-bold d-flex align-items-center gap-2 mb-3" style={{ color: t.text }}>
                  <PersonFill size={15} color="#0ea5e9" />
                  Personal information
                </h6>
                <div className="row g-3">
                  <div className="col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-1" style={{ fontSize: "10.5px", color: t.textMuted }}>
                      <PersonFill size={12} />
                      Full name
                    </div>
                    <div className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                      {viewingTeacher.name || "—"}
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-1" style={{ fontSize: "10.5px", color: t.textMuted }}>
                      <CreditCard2FrontFill size={12} />
                      NIC
                    </div>
                    <div className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                      {viewingTeacher.nic || "—"}
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-1" style={{ fontSize: "10.5px", color: t.textMuted }}>
                      <CalendarFill size={12} />
                      Date of birth
                    </div>
                    <div className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                      {viewingTeacher.dob || "—"}
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-1" style={{ fontSize: "10.5px", color: t.textMuted }}>
                      <TelephoneFill size={12} />
                      Phone number
                    </div>
                    <div className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                      {viewingTeacher.phone || "—"}
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-1" style={{ fontSize: "10.5px", color: t.textMuted }}>
                      <EnvelopeFill size={12} />
                      Email address
                    </div>
                    <div className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                      {viewingTeacher.email || "—"}
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="d-flex align-items-center gap-2 mb-1" style={{ fontSize: "10.5px", color: t.textMuted }}>
                      <GeoAltFill size={12} />
                      Address
                    </div>
                    <div className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                      {viewingTeacher.address || "—"}
                    </div>
                  </div>
                </div>
              </div>

              {/* ---- Teaching information ---- */}
              <div className="rounded-4 p-4 mb-4" style={{ background: t.surfaceSoft }}>
                <h6 className="fw-bold d-flex align-items-center gap-2 mb-3" style={{ color: t.text }}>
                  <BookFill size={15} color="#4f46e5" />
                  Teaching information
                </h6>
                <div className="mb-3">
                  <div style={{ fontSize: "10.5px", color: t.textMuted }} className="mb-1">
                    Subject
                  </div>
                  {viewingTeacher.subject ? (
                    <span
                      className="rounded-pill px-3 py-1 fw-bold"
                      style={{ background: "#0ea5e91f", color: "#0ea5e9", fontSize: "12px" }}
                    >
                      {viewingTeacher.subject}
                    </span>
                  ) : (
                    <span style={{ fontSize: "12.5px", color: t.textFaint }}>Not assigned</span>
                  )}
                </div>
                <div>
                  <div style={{ fontSize: "10.5px", color: t.textMuted }} className="mb-2">
                    Grades
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    {teacherGradeBadges(viewingTeacher).length > 0 ? (
                      teacherGradeBadges(viewingTeacher).map((badge) => (
                        <span
                          key={badge}
                          className="rounded-pill px-3 py-1 fw-bold"
                          style={{ background: "#4f46e51f", color: "#4f46e5", fontSize: "11.5px" }}
                        >
                          {badge}
                        </span>
                      ))
                    ) : (
                      <span style={{ fontSize: "12.5px", color: t.textFaint }}>No grades assigned</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="d-flex gap-2">
                <button
                  className="btn rounded-pill fw-bold flex-grow-1"
                  style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}`, fontSize: "13px", padding: "10px" }}
                  onClick={() => setViewingTeacher(null)}
                >
                  Close
                </button>
                <button
                  className="btn rounded-pill fw-bold border-0 flex-grow-1 d-flex align-items-center justify-content-center gap-2"
                  style={{ background: COLORS.primary, color: COLORS.white, fontSize: "13px", padding: "10px" }}
                  onClick={() => {
                    setEditingTeacherId(viewingTeacher._id);
                    setViewingTeacher(null);
                  }}
                >
                  <PencilSquare size={13} />
                  Edit teacher
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= EDIT TEACHER MODAL ================= */}
      {editingTeacherId && (
        <AdminEditTeacherModal
          teacherId={editingTeacherId}
          darkMode={darkMode}
          onClose={() => setEditingTeacherId(null)}
          onUpdated={loadTeachers}
        />
      )}

      <style>{`
        .action-pill-btn {
          transition: transform 0.15s ease, filter 0.15s ease;
        }
        .action-pill-btn:hover {
          transform: translateY(-2px);
          filter: brightness(0.95);
        }
      `}</style>
    </div>
  );
}

export default AdminTeachers;