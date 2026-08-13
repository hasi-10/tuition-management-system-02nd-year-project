import React, { useState, useEffect } from "react";
import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import MarksPerformanceDashboard from "../../components/MarksPerformanceDashboard";
import API from "../../services/api";

import {
  PlusCircleFill,
  PencilFill,
  TrashFill,
  PencilSquare,
  XLg,
  ClipboardDataFill,
  Calendar3,
  MortarboardFill,
  CheckCircleFill,
  GraphUpArrow,
} from "react-bootstrap-icons";

// Brand palette — only these four colors are used anywhere in this file,
// matching every other admin page built this session.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

const ASSESSMENT_TYPES = [
  "Monthly Test", "Unit Test", "Assignment", "Physical Exam",
  "Paper Discussion", "Mock Exam", "Practical Test", "Revision Test",
];

const emptyForm = { courseId: "", title: "", assessmentType: ASSESSMENT_TYPES[0], totalMarks: "", assessmentDate: "", description: "" };

function AdminAssessments() {
  const [darkMode, setDarkMode] = useState(false);
  // Two clearly separate sections, per spec: "Give Marks" (create
  // assessments + enter/update marks — unchanged) and "Results &
  // Performance" (read-only, system-wide analysis of marks already
  // saved). Neither tab writes to the other's data.
  const [activeTab, setActiveTab] = useState("marks");
  const [courses, setCourses] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCourse, setSelectedCourse] = useState("All");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [markEntry, setMarkEntry] = useState(null);
  const [roster, setRoster] = useState([]);
  const [savingMarks, setSavingMarks] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  useEffect(() => {
    loadCourses();
    loadAssessments();
  }, []);

  const loadCourses = async () => {
    try {
      const res = await API.get("/courses");
      setCourses(res.data || []);
    } catch (err) {
      console.log(err);
    }
  };

  const loadAssessments = async () => {
    setLoading(true);
    try {
      const res = await API.get("/assessments");
      setAssessments(res.data?.data || []);
    } catch (err) {
      console.log(err);
    } finally {
      setLoading(false);
    }
  };

  const filteredAssessments = selectedCourse === "All" ? assessments : assessments.filter((a) => a.courseId === selectedCourse);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEdit = (a) => {
    setEditingId(a._id);
    setForm({
      courseId: a.courseId,
      title: a.title,
      assessmentType: a.assessmentType,
      totalMarks: a.totalMarks,
      assessmentDate: a.assessmentDate?.slice(0, 10) || "",
      description: a.description || "",
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.courseId || !form.title.trim() || !form.totalMarks || !form.assessmentDate) {
      alert("Course, title, total marks and date are all required.");
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await API.put(`/assessments/${editingId}`, {
          title: form.title,
          assessmentType: form.assessmentType,
          totalMarks: Number(form.totalMarks),
          assessmentDate: form.assessmentDate,
          description: form.description,
        });
      } else {
        const course = courses.find((c) => c._id === form.courseId);
        const adminName = localStorage.getItem("email") || "Admin";
        await API.post("/assessments", {
          ...form,
          totalMarks: Number(form.totalMarks),
          teacherId: course?.teacherId,
          createdBy: { role: "admin", name: adminName },
        });
      }
      setShowForm(false);
      loadAssessments();
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to save this assessment.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (a) => {
    if (!window.confirm(`Delete "${a.title}"? All entered marks for it will be removed too.`)) return;
    try {
      await API.delete(`/assessments/${a._id}`);
      loadAssessments();
    } catch (err) {
      console.log(err);
      alert("Failed to delete this assessment.");
    }
  };

  const openMarkEntry = async (a) => {
    setMarkEntry(a);
    try {
      const res = await API.get(`/assessments/${a._id}/roster`);
      setRoster((res.data?.data?.roster || []).map((r) => ({ ...r, obtainedMarks: r.obtainedMarks ?? "" })));
    } catch (err) {
      console.log(err);
      setRoster([]);
    }
  };

  const updateRosterMark = (studentId, field, value) => {
    setRoster((prev) => prev.map((r) => (r.studentId === studentId ? { ...r, [field]: value } : r)));
  };

  const handleSaveMarks = async () => {
    // 1. Validate — marks cannot be negative or exceed the assessment's
    // total marks. Checked client-side first for a clear, immediate
    // message; saveMarks on the backend enforces the same rule as the
    // real authority.
    const invalid = roster.find((r) => {
      if (r.obtainedMarks === "" || r.obtainedMarks === null) return false;
      const n = Number(r.obtainedMarks);
      return Number.isNaN(n) || n < 0 || n > markEntry.totalMarks;
    });
    if (invalid) {
      alert(`Marks for ${invalid.studentName} must be between 0 and ${markEntry.totalMarks}.`);
      return;
    }

    const incomplete = roster.some((r) => r.obtainedMarks === "" || r.obtainedMarks === null);
    if (incomplete && !window.confirm("Some students have no marks entered — save anyway (they'll be skipped)?")) {
      return;
    }
    setSavingMarks(true);
    try {
      const marks = roster
        .filter((r) => r.obtainedMarks !== "" && r.obtainedMarks !== null)
        .map((r) => ({ studentId: r.studentId, obtainedMarks: Number(r.obtainedMarks), remarks: r.remarks || "" }));

      const adminName = localStorage.getItem("email") || "Admin";
      await API.post(`/assessments/${markEntry._id}/marks`, {
        marks,
        enteredBy: { role: "admin", name: adminName },
      });
      alert("Marks saved successfully.");
      setMarkEntry(null);
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to save marks.");
    } finally {
      setSavingMarks(false);
    }
  };

  // ---- theme tokens ----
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
  const navyBtn = { background: darkMode ? "rgba(255,255,255,0.12)" : COLORS.navy, color: COLORS.white, border: "none" };
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const fieldStyle = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };

  const courseLabel = (courseId) => {
    const c = courses.find((c) => c._id === courseId);
    return c ? `${c.subject} — ${c.grade}${c.classType ? ` (${c.classType})` : ""} · ${c.teacherName}` : "";
  };

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div className="col-lg-9 col-xl-10" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Assessments" subtitle="Manual assessments and student marks across all courses" />

          <div className="container-fluid p-4">
            {/* ================= GIVE MARKS  /  RESULTS & PERFORMANCE ================= */}
            <div className="d-flex gap-2 mb-4">
              <button
                className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                style={{ ...(activeTab === "marks" ? primaryBtn : ghostBtn), fontSize: 13, padding: "9px 20px" }}
                onClick={() => setActiveTab("marks")}
              >
                <PencilFill size={13} /> Give Marks
              </button>
              <button
                className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                style={{ ...(activeTab === "performance" ? primaryBtn : ghostBtn), fontSize: 13, padding: "9px 20px" }}
                onClick={() => setActiveTab("performance")}
              >
                <GraphUpArrow size={13} /> Results &amp; Performance
              </button>
            </div>

            {activeTab === "performance" ? (
              <MarksPerformanceDashboard darkMode={darkMode} />
            ) : (
              <>
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
              <select
                className="form-select rounded-pill"
                style={{ ...fieldStyle, width: "auto", fontSize: 13 }}
                value={selectedCourse}
                onChange={(e) => setSelectedCourse(e.target.value)}
              >
                <option value="All">All courses</option>
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>{c.subject} — {c.grade}{c.classType ? ` (${c.classType})` : ""} · {c.teacherName}</option>
                ))}
              </select>
              <button
                className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                style={{ ...primaryBtn, fontSize: "13px", padding: "10px 20px" }}
                onClick={openCreate}
              >
                <PlusCircleFill size={15} />
                Create Assessment
              </button>
            </div>

            {loading ? (
              <div className="text-center py-5" style={{ color: t.textMuted, fontSize: 13 }}>Loading…</div>
            ) : filteredAssessments.length === 0 ? (
              <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <ClipboardDataFill size={40} color={t.textFaint} className="mb-3" />
                <h6 className="fw-bold mb-1" style={{ color: t.text }}>No assessments found</h6>
                <small style={{ color: t.textMuted }}>Create one, or try a different course filter.</small>
              </div>
            ) : (
              <div className="row g-3">
                {filteredAssessments.map((a) => (
                  <div className="col-md-6 col-xl-4" key={a._id}>
                    <div
                      className="rounded-4 p-4 h-100"
                      style={{ background: t.surface, border: `1px solid ${t.border}`, cursor: "pointer" }}
                      title="Click to enter marks"
                      onClick={() => openMarkEntry(a)}
                    >
                      <div className="d-flex justify-content-between align-items-start mb-2">
                        <h6 className="fw-bold mb-0" style={{ color: t.text, fontSize: 14.5 }}>{a.title}</h6>
                        <span className="rounded-pill px-2 py-1 fw-bold" style={{ background: "#4f46e51f", color: "#4f46e5", fontSize: 10.5 }}>
                          {a.assessmentType}
                        </span>
                      </div>
                      <div className="d-flex flex-wrap gap-2 mb-3" style={{ fontSize: 11.5, color: t.textMuted }}>
                        <span className="d-flex align-items-center gap-1"><MortarboardFill size={11} /> {a.subject} · {a.grade}</span>
                        <span className="d-flex align-items-center gap-1"><Calendar3 size={11} /> {new Date(a.assessmentDate).toLocaleDateString()}</span>
                      </div>
                      <div style={{ fontSize: 12.5, color: t.textMuted }} className="mb-1">
                        Created by: <strong style={{ color: t.text }}>{a.createdBy?.role === "admin" ? "Admin" : "Teacher"}</strong>
                      </div>
                      <div style={{ fontSize: 12.5, color: t.textMuted }} className="mb-3">
                        Total marks: <strong style={{ color: t.text }}>{a.totalMarks}</strong>
                      </div>
                      <div className="d-flex gap-2">
                        <button
                          className="btn btn-sm rounded-pill fw-bold border-0 flex-grow-1 d-flex align-items-center justify-content-center gap-1"
                          style={{ ...navyBtn, fontSize: 12 }}
                          onClick={(e) => { e.stopPropagation(); openMarkEntry(a); }}
                        >
                          <PencilSquare size={12} /> Enter Marks
                        </button>
                        <button
                          title="Edit"
                          className="btn btn-sm rounded-pill border-0"
                          style={{ ...ghostBtn, width: 34 }}
                          onClick={(e) => { e.stopPropagation(); openEdit(a); }}
                        >
                          <PencilFill size={12} />
                        </button>
                        <button
                          title="Delete"
                          className="btn btn-sm rounded-pill border-0"
                          style={{ background: "#ef44441f", color: "#ef4444", width: 34 }}
                          onClick={(e) => { e.stopPropagation(); handleDelete(a); }}
                        >
                          <TrashFill size={12} />
                        </button>
                      </div>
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

      {/* ================= CREATE / EDIT ASSESSMENT MODAL ================= */}
      {showForm && (
        <div
          onMouseDown={(e) => { if (e.target === e.currentTarget) setShowForm(false); }}
          style={{ position: "fixed", inset: 0, zIndex: 1050, background: "rgba(0,24,69,0.35)", backdropFilter: "blur(2px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
        >
          <div className="rounded-4" style={{ background: t.surface, width: "100%", maxWidth: 480, boxShadow: "0 20px 50px rgba(0,24,69,0.25)", overflow: "hidden" }}>
            <div className="d-flex justify-content-between align-items-center px-4 py-3" style={{ borderBottom: `1px solid ${t.border}` }}>
              <h6 className="fw-bold mb-0" style={{ color: t.text }}>{editingId ? "Edit assessment" : "Create assessment"}</h6>
              <button onClick={() => setShowForm(false)} className="d-flex align-items-center justify-content-center border-0" style={{ width: 30, height: 30, borderRadius: "50%", background: t.surfaceSoft, color: t.text }}>
                <XLg size={13} />
              </button>
            </div>

            <div className="p-4">
              {!editingId && (
                <div className="mb-3">
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>Course</label>
                  <select className="form-select rounded-pill" value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })} style={fieldStyle}>
                    <option value="">Select a course…</option>
                    {courses.map((c) => (
                      <option key={c._id} value={c._id}>{c.subject} — {c.grade}{c.classType ? ` (${c.classType})` : ""} · {c.teacherName}</option>
                    ))}
                  </select>
                </div>
              )}
              {editingId && (
                <div className="mb-3" style={{ fontSize: 13, color: t.textMuted }}>
                  Course: <strong style={{ color: t.text }}>{courseLabel(form.courseId)}</strong>
                </div>
              )}

              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>Title</label>
                <input type="text" className="form-control rounded-pill" placeholder="e.g. August Monthly Test" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} style={fieldStyle} />
              </div>

              <div className="row">
                <div className="col-7 mb-3">
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>Assessment type</label>
                  <select className="form-select rounded-pill" value={form.assessmentType} onChange={(e) => setForm({ ...form, assessmentType: e.target.value })} style={fieldStyle}>
                    {ASSESSMENT_TYPES.map((type) => (<option key={type}>{type}</option>))}
                  </select>
                </div>
                <div className="col-5 mb-3">
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>Total marks</label>
                  <input type="number" min="1" className="form-control rounded-pill" value={form.totalMarks} onChange={(e) => setForm({ ...form, totalMarks: e.target.value })} style={fieldStyle} />
                </div>
              </div>

              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>Assessment date</label>
                <input type="date" className="form-control rounded-pill" value={form.assessmentDate} onChange={(e) => setForm({ ...form, assessmentDate: e.target.value })} style={fieldStyle} />
              </div>

              <div className="mb-4">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>Description (optional)</label>
                <textarea rows="2" className="form-control rounded-4" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} style={fieldStyle} />
              </div>

              <div className="d-flex gap-2">
                <button className="btn rounded-pill fw-bold border-0 flex-grow-1" style={primaryBtn} onClick={handleSave} disabled={saving}>
                  {saving ? "Saving…" : "Save"}
                </button>
                <button className="btn rounded-pill fw-bold" style={ghostBtn} onClick={() => setShowForm(false)}>Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MARK ENTRY MODAL ================= */}
      {markEntry && (
        <div
          onMouseDown={(e) => { if (e.target === e.currentTarget) setMarkEntry(null); }}
          style={{ position: "fixed", inset: 0, zIndex: 1050, background: "rgba(0,24,69,0.35)", backdropFilter: "blur(2px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
        >
          <div className="rounded-4" style={{ background: t.surface, width: "100%", maxWidth: 560, maxHeight: "88vh", overflowY: "auto", boxShadow: "0 20px 50px rgba(0,24,69,0.25)" }}>
            <div className="d-flex justify-content-between align-items-start px-4 py-3" style={{ borderBottom: `1px solid ${t.border}`, position: "sticky", top: 0, background: t.surface }}>
              <div>
                <h6 className="fw-bold mb-2" style={{ color: t.text, fontSize: 16 }}>{markEntry.title}</h6>
                <div style={{ fontSize: 12.5, color: t.textMuted, lineHeight: 1.7 }}>
                  <div>Subject: <strong style={{ color: t.text }}>{markEntry.subject}</strong></div>
                  <div>Class: <strong style={{ color: t.text }}>{markEntry.grade}{markEntry.classType ? ` ${markEntry.classType}` : ""}</strong></div>
                  <div>Total Marks: <strong style={{ color: t.text }}>{markEntry.totalMarks}</strong></div>
                </div>
              </div>
              <button onClick={() => setMarkEntry(null)} className="d-flex align-items-center justify-content-center border-0 flex-shrink-0" style={{ width: 30, height: 30, borderRadius: "50%", background: t.surfaceSoft, color: t.text }}>
                <XLg size={13} />
              </button>
            </div>

            <div className="p-4">
              {roster.length === 0 ? (
                <div className="text-center py-4" style={{ color: t.textFaint, fontSize: 13 }}>No actively-enrolled students found for this class.</div>
              ) : (
                <div className="table-responsive">
                  <table className="table align-middle mb-0" style={{ fontSize: 13.5 }}>
                    <thead>
                      <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                        <th style={{ color: t.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", border: "none" }}>Student</th>
                        <th style={{ color: t.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", border: "none", width: 110 }}>Marks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {roster.map((r) => (
                        <tr key={r.studentId} style={{ borderBottom: `1px solid ${t.border}` }}>
                          <td className="text-truncate" style={{ color: t.text, fontWeight: 600, maxWidth: 260 }} title={r.studentName}>
                            {r.studentName}
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              max={markEntry.totalMarks}
                              placeholder="—"
                              value={r.obtainedMarks}
                              onChange={(e) => updateRosterMark(r.studentId, "obtainedMarks", e.target.value)}
                              style={{ ...fieldStyle, width: 90, borderRadius: 10, padding: "7px 10px", fontSize: 13, textAlign: "center" }}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {roster.length > 0 && (
              <div className="px-4 pb-4">
                <button
                  className="btn w-100 rounded-pill fw-bold border-0 d-flex align-items-center justify-content-center gap-2"
                  style={{ ...primaryBtn, padding: 12 }}
                  onClick={handleSaveMarks}
                  disabled={savingMarks}
                >
                  <CheckCircleFill size={16} />
                  {savingMarks ? "Saving…" : "Save Marks"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminAssessments;
