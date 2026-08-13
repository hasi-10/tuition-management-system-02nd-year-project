import React, { useState, useEffect } from "react";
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
  PersonFill,
  ReplyFill,
} from "react-bootstrap-icons";
import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";
import API from "../../services/api";

const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

const REQUEST_TYPES = [
  "Schedule Change",
  "Fee Request",
  "New Class Request",
  "Leave Request",
  "Study Material Approval",
  "Technical Support",
  "General Request",
];

const PRIORITIES = ["Low", "Medium", "High"];

const EMPTY_FORM = {
  requestType: REQUEST_TYPES[0],
  title: "",
  description: "",
  priority: "Medium",
  attachment: null,
};

function TeacherRequests() {
  const [darkMode, setDarkMode] = useState(localStorage.getItem("theme") === "dark");
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [teacherId, setTeacherId] = useState(null);
  const [teacherName, setTeacherName] = useState("");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [viewingRequest, setViewingRequest] = useState(null);

  // Inbox — Student -> Teacher requests directed at this teacher's own
  // classes only (server-enforced via GET /teacher-requests/inbox/teacher).
  const [inboxRequests, setInboxRequests] = useState([]);
  const [loadingInbox, setLoadingInbox] = useState(true);
  const [viewingInboxRequest, setViewingInboxRequest] = useState(null);
  const [replyStatus, setReplyStatus] = useState("Replied");
  const [replyText, setReplyText] = useState("");
  const [replying, setReplying] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  useEffect(() => {
    loadRequests();
    loadInbox();
  }, []);

  const loadRequests = async () => {
    setLoading(true);
    try {
      const email = localStorage.getItem("email");
      const teacherRes = await API.get(`/teachers/email/${email}`);
      setTeacherId(teacherRes.data._id);
      setTeacherName(teacherRes.data.name);

      const res = await API.get(`/teacher-requests/teacher/${teacherRes.data._id}`);
      setRequests(res.data.data || []);
    } catch (error) {
      console.error("Error loading requests:", error);
      setRequests([]);
    } finally {
      setLoading(false);
    }
  };

  const loadInbox = async () => {
    setLoadingInbox(true);
    try {
      const res = await API.get("/teacher-requests/inbox/teacher");
      setInboxRequests(res.data.data || []);
    } catch (error) {
      console.error("Error loading student requests:", error);
      setInboxRequests([]);
    } finally {
      setLoadingInbox(false);
    }
  };

  const openInboxRequest = (r) => {
    setViewingInboxRequest(r);
    setReplyStatus(r.status === "Pending" ? "Replied" : r.status);
    setReplyText(r.adminComment || "");
  };

  const sendReply = async () => {
    if (!viewingInboxRequest) return;
    setReplying(true);
    try {
      await API.put(`/teacher-requests/${viewingInboxRequest._id}/status`, {
        status: replyStatus,
        adminComment: replyText,
      });
      setViewingInboxRequest(null);
      loadInbox();
    } catch (error) {
      console.error(error);
      alert(error.response?.data?.message || "Failed to send reply.");
    } finally {
      setReplying(false);
    }
  };

  const handleCreate = async () => {
    if (!formData.title.trim()) {
      alert("Please enter a title.");
      return;
    }
    if (!formData.description.trim()) {
      alert("Please enter a description.");
      return;
    }

    try {
      setSaving(true);

      const body = new FormData();
      body.append("teacherId", teacherId);
      body.append("teacherName", teacherName);
      body.append("requestType", formData.requestType);
      body.append("title", formData.title);
      body.append("description", formData.description);
      body.append("priority", formData.priority);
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
  const primaryBtn = { background: COLORS.primary, color: COLORS.white, border: "none", boxShadow: "0 6px 16px rgba(255,146,4,0.30)" };
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };

  const statusTone = (status) => {
    if (status === "Approved" || status === "Completed") return { color: "#10b981", icon: CheckCircleFill };
    if (status === "Rejected") return { color: "#ef4444", icon: XCircleFill };
    if (status === "Under Review" || status === "Replied") return { color: "#0ea5e9", icon: EyeFill };
    return { color: "#f59e0b", icon: HourglassSplit };
  };

  const STATUS_OPTIONS = ["Pending", "Under Review", "Replied", "Approved", "Rejected", "Completed"];

  const priorityTone = (priority) => {
    if (priority === "High") return { bg: "rgba(239,68,68,0.14)", color: "#ef4444" };
    if (priority === "Low") return { bg: "rgba(16,185,129,0.14)", color: "#10b981" };
    return { bg: "rgba(245,158,11,0.14)", color: "#f59e0b" };
  };

  const formatDate = (d) => new Date(d).toLocaleDateString();

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <TeacherSidebar />

      <div className="flex-grow-1" style={{ background: t.page, minHeight: "100vh", overflowY: "auto", height: "100vh" }}>
        <TeacherTopNavbar title="Request Management" subtitle="Send requests to the admin and track their status" />

        <div className="container-fluid p-4">
          <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
              <div>
                <h5 className="fw-bold mb-0" style={{ color: t.text }}>
                  My requests
                </h5>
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
                Create request
              </button>
            </div>

            {loading ? (
              <div className="text-center py-5" style={{ color: t.textMuted, fontSize: "13px" }}>
                Loading requests...
              </div>
            ) : requests.length === 0 ? (
              <div className="text-center py-5">
                <ChatSquareTextFill size={36} color={t.textFaint} />
                <h6 className="fw-bold mt-3 mb-1" style={{ color: t.text }}>
                  No requests yet
                </h6>
                <p style={{ color: t.textMuted, fontSize: "13px" }}>
                  Need a schedule change, a fee update, or leave approval? Create a request above.
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                      {["Type", "Title", "Priority", "Status", "Created", ""].map((h, i) => (
                        <th
                          key={i}
                          style={{
                            fontSize: "11.5px",
                            fontWeight: 700,
                            color: t.textMuted,
                            textTransform: "uppercase",
                            letterSpacing: "0.4px",
                            border: "none",
                            padding: "10px 8px",
                          }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((r) => {
                      const tone = statusTone(r.status);
                      const pTone = priorityTone(r.priority);
                      return (
                        <tr key={r._id} style={{ borderBottom: `1px solid ${t.border}` }}>
                          <td style={{ fontSize: "13px", color: t.textMuted, padding: "12px 8px" }}>{r.requestType}</td>
                          <td className="fw-bold" style={{ fontSize: "13.5px", color: t.text, padding: "12px 8px" }}>
                            {r.title}
                          </td>
                          <td style={{ padding: "12px 8px" }}>
                            <span
                              className="rounded-pill px-3 py-1 fw-bold"
                              style={{ background: pTone.bg, color: pTone.color, fontSize: "10.5px" }}
                            >
                              {r.priority}
                            </span>
                          </td>
                          <td style={{ padding: "12px 8px" }}>
                            <span
                              className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1"
                              style={{ background: `${tone.color}1f`, color: tone.color, fontSize: "10.5px" }}
                            >
                              <tone.icon size={10} />
                              {r.status}
                            </span>
                          </td>
                          <td style={{ fontSize: "12.5px", color: t.textMuted, padding: "12px 8px" }}>
                            {formatDate(r.createdAt)}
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

          {/* ================= STUDENT REQUESTS (inbox) ================= */}
          <div className="rounded-4 p-4 mt-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
            <div className="mb-4">
              <h5 className="fw-bold mb-0" style={{ color: t.text }}>
                Student requests
              </h5>
              <small style={{ color: t.textMuted }}>
                {inboxRequests.length} request{inboxRequests.length !== 1 ? "s" : ""} from students in your classes
              </small>
            </div>

            {loadingInbox ? (
              <div className="text-center py-5" style={{ color: t.textMuted, fontSize: "13px" }}>
                Loading requests...
              </div>
            ) : inboxRequests.length === 0 ? (
              <div className="text-center py-5">
                <PersonFill size={36} color={t.textFaint} />
                <h6 className="fw-bold mt-3 mb-1" style={{ color: t.text }}>
                  No student requests yet
                </h6>
                <p style={{ color: t.textMuted, fontSize: "13px" }}>
                  Requests students send to you will show up here.
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                      {["Student", "Subject", "Type", "Date", "Status", ""].map((h, i) => (
                        <th
                          key={i}
                          style={{
                            fontSize: "11.5px",
                            fontWeight: 700,
                            color: t.textMuted,
                            textTransform: "uppercase",
                            letterSpacing: "0.4px",
                            border: "none",
                            padding: "10px 8px",
                          }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {inboxRequests.map((r) => {
                      const tone = statusTone(r.status);
                      return (
                        <tr key={r._id} style={{ borderBottom: `1px solid ${t.border}` }}>
                          <td className="fw-bold" style={{ fontSize: "13.5px", color: t.text, padding: "12px 8px" }}>
                            {r.studentName}
                          </td>
                          <td style={{ fontSize: "13px", color: t.text, padding: "12px 8px" }}>{r.title}</td>
                          <td style={{ fontSize: "13px", color: t.textMuted, padding: "12px 8px" }}>{r.requestType}</td>
                          <td style={{ fontSize: "12.5px", color: t.textMuted, padding: "12px 8px" }}>{formatDate(r.createdAt)}</td>
                          <td style={{ padding: "12px 8px" }}>
                            <span
                              className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1"
                              style={{ background: `${tone.color}1f`, color: tone.color, fontSize: "10.5px" }}
                            >
                              <tone.icon size={10} />
                              {r.status}
                            </span>
                          </td>
                          <td style={{ padding: "12px 8px" }}>
                            <button
                              title="View & reply"
                              className="d-flex align-items-center justify-content-center rounded-circle border-0"
                              style={{ width: "32px", height: "32px", background: t.surfaceSoft, color: t.text }}
                              onClick={() => openInboxRequest(r)}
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
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowCreateModal(false);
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
              background: darkMode ? COLORS.navy : COLORS.white,
              width: "100%",
              maxWidth: "560px",
              maxHeight: "90vh",
              overflowY: "auto",
              boxShadow: "0 20px 50px rgba(0,24,69,0.25)",
            }}
          >
            <div
              className="d-flex justify-content-between align-items-center px-4 py-3"
              style={{ borderBottom: `1px solid ${t.border}` }}
            >
              <h6 className="fw-bold mb-0" style={{ color: t.text }}>
                Create request
              </h6>
              <button
                onClick={() => setShowCreateModal(false)}
                className="d-flex align-items-center justify-content-center border-0"
                style={{ width: "32px", height: "32px", borderRadius: "50%", background: t.surfaceSoft, color: t.text }}
              >
                <XLg size={14} />
              </button>
            </div>

            <div className="p-4">
              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                  Request type
                </label>
                <select
                  className="form-select rounded-pill"
                  value={formData.requestType}
                  onChange={(e) => setFormData({ ...formData, requestType: e.target.value })}
                  style={fieldStyle}
                >
                  {REQUEST_TYPES.map((rt) => (
                    <option key={rt} value={rt}>
                      {rt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                  Title
                </label>
                <input
                  type="text"
                  className="form-control rounded-pill"
                  placeholder="e.g. Change Grade 10 class time"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  style={fieldStyle}
                />
              </div>

              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                  Description
                </label>
                <textarea
                  rows="4"
                  className="form-control rounded-4"
                  placeholder="Explain your request in detail..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  style={fieldStyle}
                />
              </div>

              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                  Priority
                </label>
                <div className="d-flex gap-2">
                  {PRIORITIES.map((p) => {
                    const active = formData.priority === p;
                    const tone = priorityTone(p);
                    return (
                      <button
                        type="button"
                        key={p}
                        className="btn rounded-pill fw-bold flex-grow-1 border-0"
                        style={{
                          fontSize: "13px",
                          padding: "9px 0",
                          background: active ? tone.color : t.surfaceSoft,
                          color: active ? COLORS.white : t.text,
                        }}
                        onClick={() => setFormData({ ...formData, priority: p })}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mb-4">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                  Attachment (optional)
                </label>
                <label
                  className="btn rounded-pill fw-bold d-inline-flex align-items-center gap-2"
                  style={{ ...ghostBtn, fontSize: "13px", padding: "9px 18px", cursor: "pointer" }}
                >
                  <Paperclip size={14} />
                  {formData.attachment ? formData.attachment.name : "Upload file"}
                  <input
                    type="file"
                    className="d-none"
                    onChange={(e) => setFormData({ ...formData, attachment: e.target.files[0] })}
                  />
                </label>
              </div>

              <div className="d-flex gap-2">
                <button
                  className="btn rounded-pill fw-bold border-0 flex-grow-1"
                  style={{ ...primaryBtn, fontSize: "14px", padding: "11px 0" }}
                  onClick={handleCreate}
                  disabled={saving}
                >
                  {saving ? "Submitting..." : "Submit"}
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
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setViewingRequest(null);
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
              background: darkMode ? COLORS.navy : COLORS.white,
              width: "100%",
              maxWidth: "480px",
              maxHeight: "88vh",
              overflowY: "auto",
              boxShadow: "0 20px 50px rgba(0,24,69,0.25)",
            }}
          >
            <div
              className="d-flex justify-content-between align-items-center px-4 py-3"
              style={{ borderBottom: `1px solid ${t.border}` }}
            >
              <h6 className="fw-bold mb-0" style={{ color: t.text }}>
                Request details
              </h6>
              <button
                onClick={() => setViewingRequest(null)}
                className="d-flex align-items-center justify-content-center border-0"
                style={{ width: "30px", height: "30px", borderRadius: "50%", background: t.surfaceSoft, color: t.text }}
              >
                <XLg size={13} />
              </button>
            </div>

            <div className="p-4">
              <h5 className="fw-bold mb-1" style={{ color: t.text }}>
                {viewingRequest.title}
              </h5>
              <div className="d-flex align-items-center gap-2 mb-3">
                <span
                  className="rounded-pill px-3 py-1 fw-bold"
                  style={{ background: t.surfaceSoft, color: t.textMuted, fontSize: "10.5px" }}
                >
                  {viewingRequest.requestType}
                </span>
                {(() => {
                  const tone = statusTone(viewingRequest.status);
                  return (
                    <span
                      className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1"
                      style={{ background: `${tone.color}1f`, color: tone.color, fontSize: "10.5px" }}
                    >
                      <tone.icon size={10} />
                      {viewingRequest.status}
                    </span>
                  );
                })()}
              </div>

              <p style={{ fontSize: "13.5px", color: t.textMuted, whiteSpace: "pre-wrap" }}>
                {viewingRequest.description || "No description provided."}
              </p>

              {viewingRequest.attachment && (
                <a
                  href={`http://localhost:5000/uploads/${viewingRequest.attachment}`}
                  target="_blank"
                  rel="noreferrer"
                  className="d-inline-flex align-items-center gap-2 mb-3"
                  style={{ fontSize: "13px", color: COLORS.primary, fontWeight: 700 }}
                >
                  <Paperclip size={14} />
                  View attachment
                </a>
              )}

              <div className="rounded-4 p-3 mt-2" style={{ background: t.surfaceSoft }}>
                <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "12px", color: t.textMuted, fontWeight: 700 }}>
                  <ClockHistory size={13} />
                  Submitted {formatDate(viewingRequest.createdAt)}
                </div>
                <div className="fw-bold mb-1" style={{ fontSize: "12.5px", color: t.text }}>
                  Admin comment
                </div>
                <p className="mb-0" style={{ fontSize: "13px", color: t.textMuted }}>
                  {viewingRequest.adminComment || "No comment from admin yet."}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW & REPLY MODAL (student inbox) ================= */}
      {viewingInboxRequest && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setViewingInboxRequest(null);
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
              background: darkMode ? COLORS.navy : COLORS.white,
              width: "100%",
              maxWidth: "480px",
              maxHeight: "88vh",
              overflowY: "auto",
              boxShadow: "0 20px 50px rgba(0,24,69,0.25)",
            }}
          >
            <div
              className="d-flex justify-content-between align-items-center px-4 py-3"
              style={{ borderBottom: `1px solid ${t.border}` }}
            >
              <h6 className="fw-bold mb-0" style={{ color: t.text }}>
                Student request
              </h6>
              <button
                onClick={() => setViewingInboxRequest(null)}
                className="d-flex align-items-center justify-content-center border-0"
                style={{ width: "30px", height: "30px", borderRadius: "50%", background: t.surfaceSoft, color: t.text }}
              >
                <XLg size={13} />
              </button>
            </div>

            <div className="p-4">
              <h5 className="fw-bold mb-1" style={{ color: t.text }}>
                {viewingInboxRequest.title}
              </h5>
              <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
                <span
                  className="rounded-pill px-3 py-1 fw-bold"
                  style={{ background: t.surfaceSoft, color: t.textMuted, fontSize: "10.5px" }}
                >
                  {viewingInboxRequest.requestType}
                </span>
                <span
                  className="rounded-pill px-3 py-1 fw-bold"
                  style={{ background: "rgba(79,70,229,0.14)", color: "#4f46e5", fontSize: "10.5px" }}
                >
                  From {viewingInboxRequest.studentName}
                </span>
                {(() => {
                  const tone = statusTone(viewingInboxRequest.status);
                  return (
                    <span
                      className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1"
                      style={{ background: `${tone.color}1f`, color: tone.color, fontSize: "10.5px" }}
                    >
                      <tone.icon size={10} />
                      {viewingInboxRequest.status}
                    </span>
                  );
                })()}
              </div>

              <p style={{ fontSize: "13.5px", color: t.textMuted, whiteSpace: "pre-wrap" }}>
                {viewingInboxRequest.description || "No message provided."}
              </p>

              {viewingInboxRequest.attachment && (
                <a
                  href={`http://localhost:5000/uploads/${viewingInboxRequest.attachment}`}
                  target="_blank"
                  rel="noreferrer"
                  className="d-inline-flex align-items-center gap-2 mb-3"
                  style={{ fontSize: "13px", color: COLORS.primary, fontWeight: 700 }}
                >
                  <Paperclip size={14} />
                  View attachment
                </a>
              )}

              <div className="mt-2 mb-3" style={{ fontSize: "12px", color: t.textMuted, fontWeight: 700 }}>
                <ClockHistory size={13} className="me-1" />
                Submitted {formatDate(viewingInboxRequest.createdAt)}
              </div>

              <label className="fw-bold mb-2 d-block" style={{ fontSize: "12.5px", color: t.text }}>
                Status
              </label>
              <select
                className="form-select rounded-pill mb-3"
                value={replyStatus}
                onChange={(e) => setReplyStatus(e.target.value)}
                style={fieldStyle}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>

              <label className="fw-bold mb-2 d-block" style={{ fontSize: "12.5px", color: t.text }}>
                Your reply
              </label>
              <textarea
                rows="3"
                className="form-control rounded-4 mb-3"
                placeholder="e.g. Please try joining using the new meeting link."
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                style={fieldStyle}
              />

              <div className="d-flex gap-2">
                <button
                  className="btn rounded-pill fw-bold border-0 flex-grow-1 d-flex align-items-center justify-content-center gap-2"
                  style={{ ...primaryBtn, fontSize: "13px", padding: "10px" }}
                  onClick={sendReply}
                  disabled={replying}
                >
                  <ReplyFill size={14} />
                  {replying ? "Sending..." : "Send reply"}
                </button>
                <button
                  className="btn rounded-pill fw-bold flex-grow-1"
                  style={ghostBtn}
                  onClick={() => setViewingInboxRequest(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TeacherRequests;
