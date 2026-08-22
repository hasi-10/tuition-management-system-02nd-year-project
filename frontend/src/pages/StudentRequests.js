import React, { useState, useEffect, useMemo } from "react";
import StudentSidebar from "../components/StudentSlidebar";
import StudentTopBar from "../components/StudentTopBar";
import API from "../services/api";
import { requestAttachmentUrl } from "../utils/fileUrls";
import {
  Plus,
  XLg,
  Paperclip,
  ClockHistory,
  HourglassSplit,
  EyeFill,
  CheckCircleFill,
  XCircleFill,
  ChatSquareTextFill,
  ShieldFill,
  PersonVideo,
} from "react-bootstrap-icons";

// Brand palette — matches every other student page.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// Same request-type vocabulary the backend enum accepts for a student
// sender — a subset of TeacherRequest.REQUEST_TYPES, reusing that same
// shared field/enum rather than inventing a separate one.
const REQUEST_TYPES = [
  "Payment Issue",
  "Course Enrollment",
  "Class Issue",
  "Timetable Issue",
  "Technical Issue",
  "Certificate Request",
  "Study Material Request",
  "Other",
];

const EMPTY_FORM = {
  recipientRole: "admin", // "admin" | "teacher"
  recipientTeacherId: "",
  requestType: REQUEST_TYPES[0],
  title: "",
  description: "",
  attachment: null,
};

// Student Requests — Student -> Admin and Student -> Teacher, reusing the
// exact same TeacherRequest collection/API the existing Teacher -> Admin
// flow already uses (see TeacherRequests.js/AdminRequests.js). Nothing
// here is a second request system.
function StudentRequests() {
  const [darkMode, setDarkMode] = useState(false);
  const [student, setStudent] = useState({ fullName: "", profileImage: "" });

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [myTeachers, setMyTeachers] = useState([]); // [{ _id, name, subject }] — only from enrolled classes
  const [enrolledSubjects, setEnrolledSubjects] = useState([]); // subjects from the student's own enrolled courses

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [viewingRequest, setViewingRequest] = useState(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadProfile();
    loadRequests();
    loadMyTeachers();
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

  const loadRequests = async () => {
    setLoading(true);
    try {
      const res = await API.get("/teacher-requests/student/my");
      setRequests(res.data.data || []);
    } catch (err) {
      console.log(err);
      setRequests([]);
    } finally {
      setLoading(false);
    }
  };

  // Reuses the existing "enrolled teachers" endpoint (Enrollment ->
  // populate Course -> populate Teacher) already built for the Student
  // Dashboard's "Teachers" page — no new API, and it's the same
  // relationship that keeps a student from messaging an unrelated teacher.
  const loadMyTeachers = async () => {
    try {
      const studentId = localStorage.getItem("userId");
      const res = await API.get(`/enrollments/student/${studentId}`);
      const enrollments = Array.isArray(res.data) ? res.data : [];
      const byId = new Map();
      enrollments.forEach((e) => {
        const teacher = e.courseId?.teacherId;
        if (teacher?._id) {
          byId.set(teacher._id, { _id: teacher._id, name: teacher.name, subject: e.courseId.subject });
        }
      });
      setMyTeachers([...byId.values()]);
      setEnrolledSubjects([...new Set(enrollments.map((e) => e.courseId?.subject).filter(Boolean))].sort());
    } catch (err) {
      console.log(err);
      setMyTeachers([]);
      setEnrolledSubjects([]);
    }
  };

  const handleCreate = async () => {
    if (!formData.title.trim()) {
      alert("Please select a subject.");
      return;
    }
    if (!formData.description.trim()) {
      alert("Please write your message.");
      return;
    }
    if (formData.recipientRole === "teacher" && !formData.recipientTeacherId) {
      alert("Please choose a teacher.");
      return;
    }

    try {
      setSaving(true);

      const body = new FormData();
      body.append("requestType", formData.requestType);
      body.append("title", formData.title);
      body.append("description", formData.description);
      body.append("recipientRole", formData.recipientRole);
      if (formData.recipientRole === "teacher") {
        body.append("recipientTeacherId", formData.recipientTeacherId);
      }
      if (formData.attachment) body.append("attachment", formData.attachment);

      await API.post("/teacher-requests", body);

      alert("Request submitted successfully!");
      setShowCreateModal(false);
      setFormData(EMPTY_FORM);
      loadRequests();
    } catch (error) {
      console.error(error);
      alert(error.response?.data?.message || "Failed to submit request.");
    } finally {
      setSaving(false);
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

  const fieldStyle = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const primaryBtn = { background: COLORS.primary, color: COLORS.white, border: "none", boxShadow: "0 6px 16px rgba(255,146,4,0.30)" };
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };

  const statusTone = (status) => {
    if (status === "Approved" || status === "Completed") return { color: "#10b981", icon: CheckCircleFill };
    if (status === "Rejected") return { color: "#ef4444", icon: XCircleFill };
    if (status === "Under Review" || status === "Replied") return { color: "#0ea5e9", icon: EyeFill };
    return { color: "#f59e0b", icon: HourglassSplit };
  };

  const recipientLabel = (r) => (r.recipientRole === "teacher" ? r.recipientTeacherName || "Teacher" : "Admin");

  const formatDate = (d) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

  const teacherOptions = useMemo(() => myTeachers, [myTeachers]);

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <StudentSidebar />

      <div className="flex-grow-1" style={{ background: t.page, minHeight: "100vh", overflowY: "auto", height: "100vh" }}>
        <div className="px-5">
          <StudentTopBar darkMode={darkMode} student={student} title="Requests" subtitle="Send and track your requests" />
        </div>

        <div className="container-fluid px-5 pt-4 pb-5">
          <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
              <div>
                <h5 className="fw-bold mb-0" style={{ color: t.text }}>My requests</h5>
                <small style={{ color: t.textMuted }}>
                  {requests.length} request{requests.length !== 1 ? "s" : ""} submitted
                </small>
              </div>
              <button
                className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                style={{ ...primaryBtn, fontSize: "13px", padding: "10px 20px" }}
                onClick={() => setShowCreateModal(true)}
              >
                <Plus size={16} />
                New request
              </button>
            </div>

            {loading ? (
              <div className="text-center py-5" style={{ color: t.textMuted, fontSize: "13px" }}>Loading requests...</div>
            ) : requests.length === 0 ? (
              <div className="text-center py-5">
                <ChatSquareTextFill size={36} color={t.textFaint} />
                <h6 className="fw-bold mt-3 mb-1" style={{ color: t.text }}>No requests yet</h6>
                <p style={{ color: t.textMuted, fontSize: "13px" }}>
                  Have a payment issue, class issue, or question for a teacher? Create a request above.
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                      {["Date", "To", "Type", "Subject", "Status", ""].map((h, i) => (
                        <th key={i} style={{ fontSize: "11.5px", fontWeight: 700, color: t.textMuted, textTransform: "uppercase", letterSpacing: "0.4px", border: "none", padding: "10px 8px" }}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((r) => {
                      const tone = statusTone(r.status);
                      return (
                        <tr key={r._id} style={{ borderBottom: `1px solid ${t.border}` }}>
                          <td style={{ fontSize: "12.5px", color: t.textMuted, padding: "12px 8px" }}>{formatDate(r.createdAt)}</td>
                          <td style={{ padding: "12px 8px" }}>
                            <span className="d-flex align-items-center gap-1" style={{ fontSize: "13px", color: t.text, fontWeight: 600 }}>
                              {r.recipientRole === "teacher" ? <PersonVideo size={12} color="#0ea5e9" /> : <ShieldFill size={12} color={COLORS.primary} />}
                              {recipientLabel(r)}
                            </span>
                          </td>
                          <td style={{ fontSize: "13px", color: t.textMuted, padding: "12px 8px" }}>{r.requestType}</td>
                          <td className="fw-bold" style={{ fontSize: "13.5px", color: t.text, padding: "12px 8px" }}>{r.title}</td>
                          <td style={{ padding: "12px 8px" }}>
                            <span className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1" style={{ background: `${tone.color}1f`, color: tone.color, fontSize: "10.5px" }}>
                              <tone.icon size={10} />
                              {r.status}
                            </span>
                          </td>
                          <td style={{ padding: "12px 8px" }}>
                            <button
                              title="View details"
                              className="d-flex align-items-center justify-content-center rounded-circle border-0"
                              style={{ width: "32px", height: "32px", background: t.surfaceSoft, color: t.text }}
                              onClick={() => setViewingRequest(r)}
                            >
                              <EyeFill size={13} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ================= CREATE REQUEST MODAL ================= */}
      {showCreateModal && (
        <div
          onMouseDown={(e) => { if (e.target === e.currentTarget) setShowCreateModal(false); }}
          style={{ position: "fixed", inset: 0, zIndex: 1050, background: "rgba(0,24,69,0.35)", backdropFilter: "blur(2px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
        >
          <div className="rounded-4" style={{ background: darkMode ? COLORS.navy : COLORS.white, width: "100%", maxWidth: "560px", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 20px 50px rgba(0,24,69,0.25)" }}>
            <div className="d-flex justify-content-between align-items-center px-4 py-3" style={{ borderBottom: `1px solid ${t.border}` }}>
              <h6 className="fw-bold mb-0" style={{ color: t.text }}>New request</h6>
              <button onClick={() => setShowCreateModal(false)} className="d-flex align-items-center justify-content-center border-0" style={{ width: "32px", height: "32px", borderRadius: "50%", background: t.surfaceSoft, color: t.text }}>
                <XLg size={14} />
              </button>
            </div>

            <div className="p-4">
              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>Request To</label>
                <div className="d-flex gap-2">
                  {[
                    { v: "admin", l: "Admin" },
                    { v: "teacher", l: "Teacher" },
                  ].map((opt) => (
                    <button
                      type="button"
                      key={opt.v}
                      className="btn rounded-pill fw-bold flex-grow-1 border-0"
                      style={{ fontSize: "13px", padding: "9px 0", background: formData.recipientRole === opt.v ? COLORS.primary : t.surfaceSoft, color: formData.recipientRole === opt.v ? COLORS.white : t.text }}
                      onClick={() => setFormData({ ...formData, recipientRole: opt.v, recipientTeacherId: "" })}
                    >
                      {opt.l}
                    </button>
                  ))}
                </div>
              </div>

              {formData.recipientRole === "teacher" && (
                <div className="mb-3">
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>Teacher</label>
                  {teacherOptions.length === 0 ? (
                    <div className="rounded-3" style={{ background: t.surfaceSoft, color: t.textFaint, fontSize: 13, padding: "12px 14px" }}>
                      No teachers found — you'll need an active enrollment first.
                    </div>
                  ) : (
                    <select
                      className="form-select rounded-pill"
                      value={formData.recipientTeacherId}
                      onChange={(e) => setFormData({ ...formData, recipientTeacherId: e.target.value })}
                      style={fieldStyle}
                    >
                      <option value="">Select a teacher…</option>
                      {teacherOptions.map((tch) => (
                        <option key={tch._id} value={tch._id}>{tch.name} – {tch.subject}</option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>Request Type</label>
                <select
                  className="form-select rounded-pill"
                  value={formData.requestType}
                  onChange={(e) => setFormData({ ...formData, requestType: e.target.value })}
                  style={fieldStyle}
                >
                  {REQUEST_TYPES.map((rt) => (<option key={rt} value={rt}>{rt}</option>))}
                </select>
              </div>

              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>Subject</label>
                {enrolledSubjects.length === 0 ? (
                  <div className="rounded-3" style={{ background: t.surfaceSoft, color: t.textFaint, fontSize: 13, padding: "12px 14px" }}>
                    No enrolled subjects found — you'll need an active enrollment first.
                  </div>
                ) : (
                  <select
                    className="form-select rounded-pill"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    style={fieldStyle}
                  >
                    <option value="">Select a subject…</option>
                    {enrolledSubjects.map((s) => (<option key={s} value={s}>{s}</option>))}
                  </select>
                )}
              </div>

              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>Message</label>
                <textarea
                  rows="4"
                  className="form-control rounded-4"
                  placeholder="Write your request in detail..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  style={fieldStyle}
                />
              </div>

              <div className="mb-4">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>Attachment (optional)</label>
                <label className="btn rounded-pill fw-bold d-inline-flex align-items-center gap-2" style={{ ...ghostBtn, fontSize: "13px", padding: "9px 18px", cursor: "pointer" }}>
                  <Paperclip size={14} />
                  {formData.attachment ? formData.attachment.name : "Upload file"}
                  <input type="file" className="d-none" onChange={(e) => setFormData({ ...formData, attachment: e.target.files[0] })} />
                </label>
              </div>

              <div className="d-flex gap-2">
                <button
                  className="btn rounded-pill fw-bold border-0 flex-grow-1"
                  style={{ ...primaryBtn, fontSize: "14px", padding: "11px 0" }}
                  onClick={handleCreate}
                  disabled={saving}
                >
                  {saving ? "Sending..." : "Send Request"}
                </button>
                <button
                  className="btn rounded-pill fw-bold flex-grow-1"
                  style={{ ...ghostBtn, fontSize: "14px", padding: "11px 0" }}
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW REQUEST MODAL ================= */}
      {viewingRequest && (
        <div
          onMouseDown={(e) => { if (e.target === e.currentTarget) setViewingRequest(null); }}
          style={{ position: "fixed", inset: 0, zIndex: 1050, background: "rgba(0,24,69,0.35)", backdropFilter: "blur(2px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
        >
          <div className="rounded-4" style={{ background: darkMode ? COLORS.navy : COLORS.white, width: "100%", maxWidth: "480px", maxHeight: "88vh", overflowY: "auto", boxShadow: "0 20px 50px rgba(0,24,69,0.25)" }}>
            <div className="d-flex justify-content-between align-items-center px-4 py-3" style={{ borderBottom: `1px solid ${t.border}` }}>
              <h6 className="fw-bold mb-0" style={{ color: t.text }}>Request details</h6>
              <button onClick={() => setViewingRequest(null)} className="d-flex align-items-center justify-content-center border-0" style={{ width: "30px", height: "30px", borderRadius: "50%", background: t.surfaceSoft, color: t.text }}>
                <XLg size={13} />
              </button>
            </div>

            <div className="p-4">
              <div className="mb-3">
                {[
                  { label: "Request Type", value: viewingRequest.requestType },
                  { label: "Recipient", value: recipientLabel(viewingRequest) },
                  { label: "Subject", value: viewingRequest.title },
                  { label: "Date", value: formatDate(viewingRequest.createdAt) },
                ].map((row, i, arr) => (
                  <div key={i} className="d-flex justify-content-between align-items-center py-2" style={{ borderBottom: i < arr.length - 1 ? `1px solid ${t.border}` : "none" }}>
                    <span style={{ fontSize: "12.5px", color: t.textMuted }}>{row.label}</span>
                    <span className="fw-bold" style={{ fontSize: "13px", color: t.text }}>{row.value}</span>
                  </div>
                ))}
              </div>

              <div className="mb-1 fw-bold" style={{ fontSize: "12.5px", color: t.textMuted }}>Message</div>
              <p style={{ fontSize: "13.5px", color: t.text, whiteSpace: "pre-wrap" }}>
                {viewingRequest.description || "No message provided."}
              </p>

              {viewingRequest.attachment && (
                <a
                  href={requestAttachmentUrl(viewingRequest)}
                  target="_blank"
                  rel="noreferrer"
                  className="d-inline-flex align-items-center gap-2 mb-3"
                  style={{ fontSize: "13px", color: COLORS.primary, fontWeight: 700 }}
                >
                  <Paperclip size={14} />
                  View attachment
                </a>
              )}

              <div className="d-flex align-items-center gap-2 mb-3">
                {(() => {
                  const tone = statusTone(viewingRequest.status);
                  return (
                    <span className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1" style={{ background: `${tone.color}1f`, color: tone.color, fontSize: "10.5px" }}>
                      <tone.icon size={10} />
                      {viewingRequest.status}
                    </span>
                  );
                })()}
              </div>

              <div className="rounded-4 p-3 mt-2" style={{ background: t.surfaceSoft }}>
                <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "12px", color: t.textMuted, fontWeight: 700 }}>
                  <ClockHistory size={13} />
                  Submitted {formatDate(viewingRequest.createdAt)}
                </div>
                <div className="fw-bold mb-1" style={{ fontSize: "12.5px", color: t.text }}>Response</div>
                {viewingRequest.adminComment ? (
                  <>
                    <p className="mb-1" style={{ fontSize: "13px", color: t.textMuted }}>{viewingRequest.adminComment}</p>
                    {viewingRequest.respondedAt && (
                      <div style={{ fontSize: "11.5px", color: t.textFaint }}>
                        Response date: {formatDate(viewingRequest.respondedAt)}
                      </div>
                    )}
                  </>
                ) : (
                  <p className="mb-0" style={{ fontSize: "13px", color: t.textMuted }}>No response yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default StudentRequests;
