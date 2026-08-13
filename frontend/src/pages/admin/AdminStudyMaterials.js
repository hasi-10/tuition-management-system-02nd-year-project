import React, { useState, useEffect, useMemo } from "react";
import {
  Search,
  EyeFill,
  Download,
  TrashFill,
  FileEarmarkPdfFill,
  CollectionFill,
  PersonVideo,
  PeopleFill,
  ExclamationTriangleFill,
} from "react-bootstrap-icons";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import API from "../../services/api";

// Brand palette — only these four colors, matching every other Admin page.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// Admin Study Materials — a single, searchable/filterable view over BOTH
// existing collections: StudyMaterial (teacher-uploaded lesson PDFs, via
// the existing GET /api/study-materials, now admin-gated) and
// StudentMaterialSubmission (student handwritten-work PDFs, via the
// existing GET /api/student-submissions, already admin-gated). Nothing
// here creates a new collection or duplicates either one — this only
// reads and merges what's already stored.
function AdminStudyMaterials() {
  const [darkMode, setDarkMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [materials, setMaterials] = useState([]);
  const [submissions, setSubmissions] = useState([]);

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState(""); // "" | "material" | "submission"
  const [roleFilter, setRoleFilter] = useState(""); // "" | "Teacher" | "Student"
  const [yearFilter, setYearFilter] = useState("");

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [materialsRes, submissionsRes] = await Promise.all([
        API.get("/study-materials"),
        API.get("/student-submissions"),
      ]);
      setMaterials(materialsRes.data?.data || []);
      setSubmissions(submissionsRes.data?.data || []);
    } catch (err) {
      console.log(err);
      setError(err.response?.data?.message || "Failed to load study materials.");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMaterial = async (row) => {
    if (!window.confirm(`Delete "${row.name}"? This cannot be undone.`)) return;
    try {
      await API.delete(`/study-materials/${row.id}`);
      loadAll();
    } catch (err) {
      console.log(err);
      alert("Failed to delete this material.");
    }
  };

  const handleDeleteSubmission = async (row) => {
    if (!window.confirm(`Delete ${row.uploadedBy}'s submission "${row.name}"? This cannot be undone.`)) return;
    try {
      await API.delete(`/student-submissions/${row.id}`);
      loadAll();
    } catch (err) {
      console.log(err);
      alert("Failed to delete this submission.");
    }
  };

  // /student-submissions/:id/(view|download) require a real Bearer token
  // — a plain <a href> can't attach one, so the file is fetched through
  // the shared, JWT-attaching API instance and handed to the browser as
  // a Blob. StudyMaterial's own view/download routes stay lenient
  // (attachUserIfPresent), so those keep using plain links below.
  const openSubmission = async (row, mode) => {
    try {
      const res = await API.get(`/student-submissions/${row.id}/${mode}`, { responseType: "blob" });
      const blobUrl = URL.createObjectURL(res.data);
      if (mode === "view") {
        window.open(blobUrl, "_blank");
      } else {
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = row.fileName || "submission.pdf";
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } catch (err) {
      console.log(err);
      alert(`Failed to ${mode} this submission.`);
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
  const fieldStyle = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const navyBtn = { background: darkMode ? "rgba(255,255,255,0.12)" : COLORS.navy, color: COLORS.white, border: "none" };

  const classLabel = (r) => `${r.grade || "-"}${r.classType ? ` – ${r.classType}` : ""}`;

  // Every row, from either collection, normalized to one shared shape —
  // computed fresh from the two lists on every render, never cached
  // separately, so nothing here can drift from the real stored data.
  const rows = useMemo(() => {
    const materialRows = materials.map((m) => ({
      id: m._id,
      kind: "material",
      name: m.lessonTitle,
      subject: m.subject,
      grade: m.grade,
      classType: m.classType,
      materialType: "Study Material",
      uploadedBy: m.teacherName || "Teacher",
      role: "Teacher",
      uploadDate: m.uploadedDate || m.createdAt,
      fileType: "PDF",
      fileName: m.fileName,
      status: null,
    }));
    const submissionRows = submissions.map((s) => ({
      id: s._id,
      kind: "submission",
      name: s.materialTitle || "Handwritten submission",
      subject: s.subject,
      grade: s.grade,
      classType: s.classType,
      materialType: "Student Submission",
      uploadedBy: s.studentName || "Student",
      role: "Student",
      uploadDate: s.createdAt,
      fileType: "PDF",
      fileName: s.fileName,
      status: s.status,
    }));
    return [...materialRows, ...submissionRows].sort((a, b) => new Date(b.uploadDate) - new Date(a.uploadDate));
  }, [materials, submissions]);

  const classes = useMemo(() => [...new Set(rows.map((r) => classLabel(r)))].sort(), [rows]);
  const subjects = useMemo(() => [...new Set(rows.map((r) => r.subject).filter(Boolean))].sort(), [rows]);
  const years = useMemo(
    () => [...new Set(rows.map((r) => (r.uploadDate ? new Date(r.uploadDate).getFullYear() : null)).filter(Boolean))].sort((a, b) => b - a),
    [rows]
  );

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (search && !r.name.toLowerCase().includes(search.toLowerCase()) && !r.uploadedBy.toLowerCase().includes(search.toLowerCase())) return false;
      if (classFilter && classLabel(r) !== classFilter) return false;
      if (subjectFilter && r.subject !== subjectFilter) return false;
      if (typeFilter && r.kind !== typeFilter) return false;
      if (roleFilter && r.role !== roleFilter) return false;
      if (yearFilter && (!r.uploadDate || new Date(r.uploadDate).getFullYear() !== Number(yearFilter))) return false;
      return true;
    });
  }, [rows, search, classFilter, subjectFilter, typeFilter, roleFilter, yearFilter]);

  const summary = {
    total: rows.length,
    teacherMaterials: materials.length,
    studentSubmissions: submissions.length,
    pdfFiles: rows.length, // every file in the system is a PDF today (materialUpload middleware enforces this)
  };

  const statCards = [
    { label: "Total Materials", value: summary.total, icon: CollectionFill, highlight: true },
    { label: "Teacher Materials", value: summary.teacherMaterials, icon: PersonVideo, color: "#0ea5e9" },
    { label: "Student Submissions", value: summary.studentSubmissions, icon: PeopleFill, color: "#4f46e5" },
    { label: "PDF Files", value: summary.pdfFiles, icon: FileEarmarkPdfFill, color: "#f59e0b" },
  ];

  const hasActiveFilters = search || classFilter || subjectFilter || typeFilter || roleFilter || yearFilter;
  const clearFilters = () => {
    setSearch(""); setClassFilter(""); setSubjectFilter(""); setTypeFilter(""); setRoleFilter(""); setYearFilter("");
  };

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div className="col-lg-9 col-xl-10" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Study Materials" subtitle="Manage every uploaded material and student submission" />

          <div className="container-fluid p-4">
            {loading ? (
              <div className="text-center py-5" style={{ color: t.textMuted, fontSize: 13 }}>Loading study materials…</div>
            ) : error ? (
              <div className="rounded-4 p-4 text-center" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <ExclamationTriangleFill size={28} color="#ef4444" className="mb-3" />
                <h6 className="fw-bold mb-1" style={{ color: t.text }}>Couldn't load study materials</h6>
                <p style={{ color: t.textMuted, fontSize: 13 }}>{error}</p>
                <button className="btn rounded-pill fw-bold border-0" style={{ ...navyBtn, fontSize: 13, padding: "9px 22px" }} onClick={loadAll}>
                  Try again
                </button>
              </div>
            ) : (
              <>
                {/* ================= SUMMARY CARDS ================= */}
                <div className="row g-4 mb-4">
                  {statCards.map((card, i) => (
                    <div className="col-md-6 col-xl-3" key={i}>
                      <div className="rounded-4 h-100 p-4" style={{ background: card.highlight ? COLORS.primary : t.surface, border: card.highlight ? "none" : `1px solid ${t.border}` }}>
                        <div className="d-flex justify-content-between align-items-start">
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 600, color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted }} className="mb-2">{card.label}</div>
                            <h3 className="fw-bold mb-0" style={{ color: card.highlight ? COLORS.white : t.text }}>{card.value}</h3>
                          </div>
                          <div className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 48, height: 48, background: card.highlight ? "rgba(255,255,255,0.20)" : `${card.color}1f` }}>
                            <card.icon size={20} color={card.highlight ? COLORS.white : card.color} />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* ================= SEARCH & FILTERS ================= */}
                <div className="rounded-4 p-3 mb-4 d-flex flex-wrap align-items-center gap-2" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <div className="position-relative" style={{ minWidth: 240 }}>
                    <Search className="position-absolute" size={14} style={{ top: "50%", left: 16, transform: "translateY(-50%)", color: t.textMuted }} />
                    <input
                      type="text"
                      className="form-control rounded-pill"
                      placeholder="Search by material name or uploader..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      style={{ ...fieldStyle, fontSize: 13, paddingLeft: 34 }}
                    />
                  </div>

                  <select className="form-select rounded-pill" style={{ ...fieldStyle, width: "auto", fontSize: 12.5 }} value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
                    <option value="">All classes</option>
                    {classes.map((c) => (<option key={c} value={c}>{c}</option>))}
                  </select>

                  <select className="form-select rounded-pill" style={{ ...fieldStyle, width: "auto", fontSize: 12.5 }} value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
                    <option value="">All subjects</option>
                    {subjects.map((s) => (<option key={s} value={s}>{s}</option>))}
                  </select>

                  <select className="form-select rounded-pill" style={{ ...fieldStyle, width: "auto", fontSize: 12.5 }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                    <option value="">All types</option>
                    <option value="material">Study Material</option>
                    <option value="submission">Student Submission</option>
                  </select>

                  <select className="form-select rounded-pill" style={{ ...fieldStyle, width: "auto", fontSize: 12.5 }} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                    <option value="">All uploaders</option>
                    <option value="Teacher">Teacher</option>
                    <option value="Student">Student</option>
                  </select>

                  <select className="form-select rounded-pill" style={{ ...fieldStyle, width: "auto", fontSize: 12.5 }} value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
                    <option value="">All years</option>
                    {years.map((y) => (<option key={y} value={y}>{y}</option>))}
                  </select>

                  {hasActiveFilters && (
                    <button className="btn btn-sm rounded-pill fw-bold border-0" style={{ background: t.surfaceSoft, color: t.text, fontSize: 12 }} onClick={clearFilters}>
                      Clear
                    </button>
                  )}
                </div>

                {/* ================= TABLE ================= */}
                <div className="rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}`, overflow: "hidden" }}>
                  {rows.length === 0 ? (
                    <div className="text-center py-5">
                      <FileEarmarkPdfFill size={40} color={t.textFaint} className="mb-3" />
                      <h6 className="fw-bold mb-1" style={{ color: t.text }}>No study materials yet</h6>
                      <small style={{ color: t.textMuted }}>Materials uploaded by teachers and handwritten work submitted by students will appear here.</small>
                    </div>
                  ) : filteredRows.length === 0 ? (
                    <div className="text-center py-5" style={{ color: t.textFaint, fontSize: 13 }}>
                      No materials match {hasActiveFilters ? "these filters" : "your search"}.
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table align-middle mb-0" style={{ fontSize: 12.5 }}>
                        <thead>
                          <tr style={{ background: t.surfaceSoft }}>
                            {["Material Name", "Subject", "Course/Class", "Material Type", "Uploaded By", "Role", "Upload Date", "File Type", "Actions"].map((h) => (
                              <th key={h} className="py-3 fw-bold border-0" style={{ fontSize: 11, letterSpacing: "0.4px", color: t.textMuted, textTransform: "uppercase" }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {filteredRows.map((r) => (
                            <tr key={`${r.kind}-${r.id}`} style={{ borderTop: `1px solid ${t.border}` }}>
                              <td className="text-truncate" style={{ fontSize: 13, fontWeight: 600, color: t.text, maxWidth: 200 }} title={r.name}>{r.name}</td>
                              <td style={{ color: t.textMuted }}>{r.subject || "-"}</td>
                              <td style={{ color: t.textMuted }}>{classLabel(r)}</td>
                              <td>
                                <span
                                  className="rounded-pill px-3 py-1 fw-bold"
                                  style={{
                                    background: r.kind === "submission" ? "rgba(79,70,229,0.14)" : "rgba(14,165,233,0.14)",
                                    color: r.kind === "submission" ? "#4f46e5" : "#0ea5e9",
                                    fontSize: 10.5,
                                  }}
                                >
                                  {r.materialType}
                                </span>
                              </td>
                              <td style={{ color: t.text, fontWeight: 600 }}>{r.uploadedBy}</td>
                              <td>
                                <span
                                  className="rounded-pill px-3 py-1 fw-bold"
                                  style={{
                                    background: darkMode ? "rgba(255,255,255,0.10)" : "rgba(0,24,69,0.08)",
                                    color: darkMode ? COLORS.white : COLORS.navy,
                                    fontSize: 10.5,
                                  }}
                                >
                                  {r.role}
                                </span>
                              </td>
                              <td style={{ color: t.textMuted, fontSize: 12 }}>{r.uploadDate ? new Date(r.uploadDate).toLocaleDateString() : "-"}</td>
                              <td style={{ color: t.textMuted }}>{r.fileType}</td>
                              <td>
                                <div className="d-flex align-items-center gap-2">
                                  {r.kind === "material" ? (
                                    <>
                                      <a title="View" href={`http://localhost:5000/api/study-materials/${r.id}/view`} target="_blank" rel="noreferrer"
                                        className="d-flex align-items-center justify-content-center rounded-circle border-0" style={{ width: 30, height: 30, background: "#0ea5e91f", color: "#0ea5e9" }}>
                                        <EyeFill size={12} />
                                      </a>
                                      <a title="Download" href={`http://localhost:5000/api/study-materials/${r.id}/download`}
                                        className="d-flex align-items-center justify-content-center rounded-circle border-0" style={{ width: 30, height: 30, background: "#10b9811f", color: "#10b981" }}>
                                        <Download size={12} />
                                      </a>
                                      <button title="Delete" onClick={() => handleDeleteMaterial(r)}
                                        className="d-flex align-items-center justify-content-center rounded-circle border-0" style={{ width: 30, height: 30, background: "#ef44441f", color: "#ef4444" }}>
                                        <TrashFill size={12} />
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <button title="View" onClick={() => openSubmission(r, "view")}
                                        className="d-flex align-items-center justify-content-center rounded-circle border-0" style={{ width: 30, height: 30, background: "#0ea5e91f", color: "#0ea5e9" }}>
                                        <EyeFill size={12} />
                                      </button>
                                      <button title="Download" onClick={() => openSubmission(r, "download")}
                                        className="d-flex align-items-center justify-content-center rounded-circle border-0" style={{ width: 30, height: 30, background: "#10b9811f", color: "#10b981" }}>
                                        <Download size={12} />
                                      </button>
                                      <button title="Delete" onClick={() => handleDeleteSubmission(r)}
                                        className="d-flex align-items-center justify-content-center rounded-circle border-0" style={{ width: 30, height: 30, background: "#ef44441f", color: "#ef4444" }}>
                                        <TrashFill size={12} />
                                      </button>
                                    </>
                                  )}
                                </div>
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
  );
}

export default AdminStudyMaterials;
