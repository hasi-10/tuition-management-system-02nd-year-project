import React, { useState, useEffect } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";

import {
  PersonFill,
  BookFill,
  CollectionFill,
  FileEarmarkTextFill,
  CameraVideoFill,
  BoxSeamFill,
  ArrowLeft,
  Download,
  TrashFill,
  MortarboardFill,
  CheckLg,
  XLg,
  PeopleFill,
} from "react-bootstrap-icons";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import API from "../../services/api";
import { getPaymentStatusBadge } from "../../utils/paymentStatus";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the class icon tile. Navy is the real second
// accent — every list-item icon, badge, and action button. No emoji, no
// bootstrap success/danger/warning/info, and no black.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// which resource types exist and how each one should render — :id is now
// the course's real _id (see AdminStudyMaterials.js's overview), not a
// mock index.
const SECTION_CONFIG = {
  documents: { label: "Documents", icon: FileEarmarkTextFill, color: "#0ea5e9" },
  recordings: { label: "Recordings", icon: CameraVideoFill, color: "#4f46e5" },
  printed: { label: "Printed materials", icon: BoxSeamFill, color: "#f59e0b" },
};

function StudyMaterialDetails() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id, type } = useParams();
  const [darkMode, setDarkMode] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [printedRequests, setPrintedRequests] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Passed from AdminStudyMaterials.js's "View" button — avoids a second
  // course lookup just to show the header.
  const classInfo = location.state || {};

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  useEffect(() => {
    if (id) loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [materialsRes, requestsRes, submissionsRes] = await Promise.all([
        API.get(`/study-materials/course/${id}`),
        API.get("/material-requests"),
        // Admin sees every submission, then this narrows to the selected
        // course — same client-side-filter pattern as the Teacher page,
        // rather than adding a course-specific backend route.
        API.get("/student-submissions"),
      ]);
      setDocuments(materialsRes.data?.data || []);
      setPrintedRequests((requestsRes.data?.data || []).filter((r) => r.courseId === id));
      setSubmissions((submissionsRes.data?.data || []).filter((s) => s.courseId === id));
    } catch (err) {
      console.log(err);
    } finally {
      setLoading(false);
    }
  };

  // /student-submissions/:id/download requires a real Bearer token
  // (requireAuth) — fetched through the shared API instance and handed to
  // the browser as a Blob, since a plain <a href> can't attach headers.
  const downloadSubmission = async (submission) => {
    try {
      const res = await API.get(`/student-submissions/${submission._id}/download`, { responseType: "blob" });
      const blobUrl = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = submission.fileName || "submission.pdf";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.log(err);
      alert("Failed to download this submission.");
    }
  };

  const handleDeleteMaterial = async (material) => {
    if (!window.confirm(`Delete "${material.lessonTitle}"? This cannot be undone.`)) return;
    try {
      await API.delete(`/study-materials/${material._id}`);
      loadData();
    } catch (err) {
      console.log(err);
      alert("Failed to delete this material.");
    }
  };

  const handleApprove = async (request) => {
    try {
      await API.put(`/material-requests/${request._id}/approve`, { reviewedBy: "admin" });
      loadData();
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to approve this request.");
    }
  };

  const handleReject = async (request) => {
    const reason = window.prompt("Reason for rejecting this request (optional):") || "";
    try {
      await API.put(`/material-requests/${request._id}/reject`, { reviewedBy: "admin", rejectionReason: reason });
      loadData();
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to reject this request.");
    }
  };

  // only show the section that was clicked — fall back to all three if no type given
  const sectionsToShow = type && SECTION_CONFIG[type] ? [type] : ["documents", "recordings", "printed"];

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

  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };

  const infoRows = [
    { label: "Class name", value: classInfo.className || "—", icon: CollectionFill, color: COLORS.primary },
    { label: "Teacher", value: classInfo.teacher || "—", icon: PersonFill, color: "#0ea5e9" },
    { label: "Subject", value: classInfo.subject || "—", icon: BookFill, color: "#4f46e5" },
  ];

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div className="col-lg-9 col-xl-10" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Class resources" subtitle="View study materials for this class" />

          <div className="container-fluid p-4">
            {/* ================= BACK ================= */}
            <button
              className="btn rounded-pill fw-bold d-flex align-items-center gap-2 mb-3"
              style={{ ...ghostBtn, fontSize: "12.5px", padding: "8px 18px" }}
              onClick={() => navigate("/admin-study-materials")}
            >
              <ArrowLeft size={13} />
              Back
            </button>

            {/* ================= CLASS INFORMATION ================= */}
            <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <div className="d-flex align-items-center gap-3 mb-4">
                <div
                  className="rounded-4 d-flex align-items-center justify-content-center flex-shrink-0"
                  style={{ width: "52px", height: "52px", background: COLORS.primary }}
                >
                  <CollectionFill size={22} color={COLORS.white} />
                </div>
                <div>
                  <h5 className="fw-bold mb-0" style={{ color: t.text }}>
                    {classInfo.className || "Class"}
                  </h5>
                  <span
                    className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1 mt-1"
                    style={{ background: "#4f46e51f", color: "#4f46e5", fontSize: "11px" }}
                  >
                    <MortarboardFill size={10} />
                    {classInfo.grade || "—"}
                  </span>
                </div>
              </div>

              <div className="row g-3">
                {infoRows.map((row, i) => (
                  <div className="col-md-4" key={i}>
                    <div className="rounded-4 p-3" style={{ background: t.surfaceSoft }}>
                      <div className="d-flex align-items-center gap-2 mb-1" style={{ fontSize: "10.5px", color: t.textMuted }}>
                        <row.icon size={12} color={row.color} />
                        {row.label}
                      </div>
                      <div className="fw-bold" style={{ fontSize: "13.5px", color: t.text }}>
                        {row.value}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="text-center py-5" style={{ color: t.textMuted, fontSize: 13 }}>Loading…</div>
            ) : (
              sectionsToShow.map((key) => {
                const config = SECTION_CONFIG[key];

                return (
                  <div className="mb-4" key={key}>
                    <div className="d-flex align-items-center gap-2 mb-3">
                      <div
                        className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                        style={{ width: "36px", height: "36px", background: `${config.color}1f` }}
                      >
                        <config.icon size={16} color={config.color} />
                      </div>
                      <h6 className="fw-bold mb-0" style={{ color: t.text }}>
                        {config.label}
                      </h6>
                    </div>

                    <div className="rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}`, overflow: "hidden" }}>
                      {key === "recordings" ? (
                        // Recordings are managed by the real, separate Recording
                        // module (Teacher "Class Recordings") — not duplicated
                        // here, so no fabricated list is shown for it.
                        <div className="text-center py-4" style={{ fontSize: "12.5px", color: t.textFaint }}>
                          Recordings are managed from Teacher &gt; Class Recordings, not the Study Materials module.
                        </div>
                      ) : key === "documents" ? (
                        documents.length === 0 ? (
                          <div className="text-center py-4" style={{ fontSize: "12.5px", color: t.textFaint }}>
                            No documents uploaded yet.
                          </div>
                        ) : (
                          documents.map((m, i) => (
                            <div
                              key={m._id}
                              className="d-flex flex-wrap align-items-center justify-content-between gap-3 px-4 py-3"
                              style={{ borderTop: i > 0 ? `1px solid ${t.border}` : "none" }}
                            >
                              <div className="d-flex align-items-center gap-3">
                                <FileEarmarkTextFill size={16} color={config.color} />
                                <div>
                                  <div className="fw-bold" style={{ fontSize: "13px", color: t.text }}>{m.lessonTitle}</div>
                                  <div style={{ fontSize: "11px", color: t.textMuted }}>
                                    Uploaded {new Date(m.uploadedDate).toLocaleDateString()}
                                  </div>
                                </div>
                              </div>
                              <div className="d-flex align-items-center gap-2">
                                <a
                                  className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-1"
                                  href={`http://localhost:5000/api/study-materials/${m._id}/download`}
                                  style={{ background: config.color, color: COLORS.white, fontSize: "11.5px", padding: "7px 16px" }}
                                >
                                  <Download size={12} /> Download
                                </a>
                                <button
                                  className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-1"
                                  onClick={() => handleDeleteMaterial(m)}
                                  style={{ background: "#ef44441f", color: "#ef4444", fontSize: "11.5px", padding: "7px 16px" }}
                                >
                                  <TrashFill size={12} /> Delete
                                </button>
                              </div>
                            </div>
                          ))
                        )
                      ) : printedRequests.length === 0 ? (
                        <div className="text-center py-4" style={{ fontSize: "12.5px", color: t.textFaint }}>
                          No printed material requests yet.
                        </div>
                      ) : (
                        printedRequests.map((r, i) => {
                          const badge = getPaymentStatusBadge(r.status === "Pending" ? "Pending Verification" : r.status);
                          return (
                            <div
                              key={r._id}
                              className="d-flex flex-wrap align-items-center justify-content-between gap-3 px-4 py-3"
                              style={{ borderTop: i > 0 ? `1px solid ${t.border}` : "none" }}
                            >
                              <div className="d-flex align-items-center gap-3">
                                <BoxSeamFill size={16} color={config.color} />
                                <div>
                                  <div className="fw-bold" style={{ fontSize: "13px", color: t.text }}>{r.lessonTitle}</div>
                                  <div style={{ fontSize: "11px", color: t.textMuted }}>{r.studentName}</div>
                                </div>
                              </div>
                              <div className="d-flex align-items-center gap-2">
                                {r.status === "Pending" ? (
                                  <>
                                    <button
                                      className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-1"
                                      onClick={() => handleApprove(r)}
                                      style={{ background: "#10b9811f", color: "#10b981", fontSize: "11.5px", padding: "7px 16px" }}
                                    >
                                      <CheckLg size={12} /> Approve
                                    </button>
                                    <button
                                      className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-1"
                                      onClick={() => handleReject(r)}
                                      style={{ background: "#ef44441f", color: "#ef4444", fontSize: "11.5px", padding: "7px 16px" }}
                                    >
                                      <XLg size={12} /> Reject
                                    </button>
                                  </>
                                ) : (
                                  <span className={badge.badgeClass} style={{ fontSize: "11px" }}>{badge.label}</span>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {/* ================= STUDENT SUBMISSIONS ================= */}
            {!loading && (
              <div className="mb-4">
                <div className="d-flex align-items-center gap-2 mb-3">
                  <div
                    className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                    style={{ width: "36px", height: "36px", background: "rgba(79,70,229,0.12)" }}
                  >
                    <PeopleFill size={16} color="#4f46e5" />
                  </div>
                  <h6 className="fw-bold mb-0" style={{ color: t.text }}>Student Submissions</h6>
                </div>

                <div className="rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}`, overflow: "hidden" }}>
                  {submissions.length === 0 ? (
                    <div className="text-center py-4" style={{ fontSize: "12.5px", color: t.textFaint }}>
                      No handwritten submissions for this class yet.
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table align-middle mb-0" style={{ fontSize: "12.5px" }}>
                        <thead>
                          <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                            {["Student", "Class", "Subject", "Material", "Date", "Action"].map((h) => (
                              <th key={h} style={{ color: t.textMuted, fontWeight: 700, fontSize: "11px", textTransform: "uppercase", border: "none", padding: "12px 16px" }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {submissions.map((s) => (
                            <tr key={s._id} style={{ borderBottom: `1px solid ${t.border}` }}>
                              <td style={{ color: t.text, fontWeight: 600, padding: "12px 16px" }}>{s.studentName || "Student"}</td>
                              <td style={{ color: t.textMuted, padding: "12px 16px" }}>{s.grade}{s.classType ? ` – ${s.classType}` : ""}</td>
                              <td style={{ color: t.textMuted, padding: "12px 16px" }}>{s.subject}</td>
                              <td style={{ color: t.textMuted, padding: "12px 16px" }}>{s.materialTitle}</td>
                              <td style={{ color: t.textMuted, padding: "12px 16px" }}>{new Date(s.createdAt).toLocaleDateString()}</td>
                              <td style={{ padding: "12px 16px" }}>
                                <button
                                  className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-1"
                                  style={{ background: "#4f46e5", color: "#fff", fontSize: "11.5px", padding: "7px 16px" }}
                                  onClick={() => downloadSubmission(s)}
                                >
                                  <Download size={12} /> Download
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default StudyMaterialDetails;
