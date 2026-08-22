import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  EyeFill,
  HourglassSplit,
  CheckCircleFill,
  XCircleFill,
  ChatSquareTextFill,
  Paperclip,
  XLg,
  Filter,
  PersonVideo,
  PersonFill,
} from "react-bootstrap-icons";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import API from "../../services/api";
import { requestAttachmentUrl } from "../../utils/fileUrls";

const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

const REQUEST_TYPES = [
  // Teacher -> Admin (existing)
  "Schedule Change",
  "Fee Request",
  "New Class Request",
  "Leave Request",
  "Study Material Approval",
  "Technical Support",
  "General Request",
  // Student -> Admin (new)
  "Payment Issue",
  "Course Enrollment",
  "Class Issue",
  "Timetable Issue",
  "Technical Issue",
  "Certificate Request",
  "Study Material Request",
  "Other",
];

const STATUSES = ["Pending", "Under Review", "Replied", "Approved", "Rejected", "Completed"];

function AdminRequests() {
  const [darkMode, setDarkMode] = useState(false);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("All Types");
  const [selectedStatus, setSelectedStatus] = useState("All Status");
  const [showFilters, setShowFilters] = useState(false);

  const [viewingRequest, setViewingRequest] = useState(null);
  const [statusDraft, setStatusDraft] = useState("Pending");
  const [commentDraft, setCommentDraft] = useState("");
  const [saving, setSaving] = useState(false);

  // GET /teacher-requests now requires a real JWT (Admin role) — this
  // covers both the existing Teacher->Admin requests and the new
  // Student->Admin ones (Student->Teacher requests never appear here,
  // they stay private to that teacher).
  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await API.get("/teacher-requests");
      setRequests(res.data.data || []);
    } catch (err) {
      console.log(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadRequests();
  }, [loadRequests]);

  const openView = (request) => {
    setViewingRequest(request);
    setStatusDraft(request.status);
    setCommentDraft(request.adminComment || "");
  };

  const saveStatus = async () => {
    if (!viewingRequest) return;
    setSaving(true);
    try {
      await API.put(`/teacher-requests/${viewingRequest._id}/status`, {
        status: statusDraft,
        adminComment: commentDraft,
      });
      await loadRequests();
      setViewingRequest(null);
    } catch (err) {
      console.log(err);
      alert("Failed to update request.");
    } finally {
      setSaving(false);
    }
  };

  const quickAction = async (status) => {
    setStatusDraft(status);
    setSaving(true);
    try {
      await API.put(`/teacher-requests/${viewingRequest._id}/status`, {
        status,
        adminComment: commentDraft,
      });
      await loadRequests();
      setViewingRequest(null);
    } catch (err) {
      console.log(err);
      alert("Failed to update request.");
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
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const navyBtn = { background: darkMode ? "rgba(255,255,255,0.12)" : COLORS.navy, color: COLORS.white, border: "none" };

  const statusTone = (status) => {
    if (status === "Approved" || status === "Completed") return { color: "#10b981", icon: CheckCircleFill };
    if (status === "Rejected") return { color: "#ef4444", icon: XCircleFill };
    if (status === "Under Review" || status === "Replied") return { color: "#0ea5e9", icon: EyeFill };
    return { color: "#f59e0b", icon: HourglassSplit };
  };

  // Sender is either a teacher (existing) or a student (new) — one small
  // helper used everywhere a row/detail needs to show "who this is from".
  const senderName = (r) => (r.senderRole === "student" ? r.studentName : r.teacherName) || "—";
  const senderRoleLabel = (r) => (r.senderRole === "student" ? "Student" : "Teacher");

  const priorityTone = (priority) => {
    if (priority === "High") return { bg: "rgba(239,68,68,0.14)", color: "#ef4444" };
    if (priority === "Low") return { bg: "rgba(16,185,129,0.14)", color: "#10b981" };
    return { bg: "rgba(245,158,11,0.14)", color: "#f59e0b" };
  };

  const stats = useMemo(() => {
    const pending = requests.filter((r) => r.status === "Pending").length;
    const underReview = requests.filter((r) => r.status === "Under Review").length;
    const approved = requests.filter((r) => r.status === "Approved" || r.status === "Completed").length;
    const rejected = requests.filter((r) => r.status === "Rejected").length;
    return { pending, underReview, approved, rejected };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      const term = search.toLowerCase();
      const matchesSearch = senderName(r).toLowerCase().includes(term) || (r.title || "").toLowerCase().includes(term);
      const matchesType = selectedType === "All Types" || r.requestType === selectedType;
      const matchesStatus = selectedStatus === "All Status" || r.status === selectedStatus;
      return matchesSearch && matchesType && matchesStatus;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requests, search, selectedType, selectedStatus]);

  const formatDate = (d) => new Date(d).toLocaleDateString();

  const StatCard = ({ icon: Icon, title, value, color, highlight }) => (
    <div
      className="rounded-4 h-100 p-4"
      style={{ background: highlight ? COLORS.primary : t.surface, border: highlight ? "none" : `1px solid ${t.border}` }}
    >
      <div className="d-flex justify-content-between align-items-start">
        <div>
          <h6
            className="text-uppercase fw-bold mb-2"
            style={{ fontSize: "11px", letterSpacing: "0.6px", color: highlight ? "rgba(255,255,255,0.85)" : t.textMuted }}
          >
            {title}
          </h6>
          <h3 className="fw-bold mb-0" style={{ color: highlight ? COLORS.white : t.text }}>
            {value}
          </h3>
        </div>
        <div
          className="rounded-circle d-flex justify-content-center align-items-center flex-shrink-0"
          style={{ width: "48px", height: "48px", background: highlight ? "rgba(255,255,255,0.20)" : `${color}1f` }}
        >
          <Icon size={20} color={highlight ? COLORS.white : color} />
        </div>
      </div>
    </div>
  );

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />
        <div className="col" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Request Management" subtitle="Review and respond to teacher requests" />

          <div className="container-fluid p-4">
            {/* ================= STATS ================= */}
            <div className="row g-4 mb-4">
              <div className="col-md-6 col-xl-3">
                <StatCard icon={HourglassSplit} title="Pending" value={stats.pending} color="#f59e0b" highlight />
              </div>
              <div className="col-md-6 col-xl-3">
                <StatCard icon={EyeFill} title="Under review" value={stats.underReview} color="#0ea5e9" />
              </div>
              <div className="col-md-6 col-xl-3">
                <StatCard icon={CheckCircleFill} title="Approved / Completed" value={stats.approved} color="#10b981" />
              </div>
              <div className="col-md-6 col-xl-3">
                <StatCard icon={XCircleFill} title="Rejected" value={stats.rejected} color="#ef4444" />
              </div>
            </div>

            {/* ================= TOOLBAR ================= */}
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
              <div className="position-relative flex-grow-1" style={{ maxWidth: "400px" }}>
                <Search
                  className="position-absolute"
                  size={15}
                  style={{ top: "50%", left: "18px", transform: "translateY(-50%)", color: t.textMuted }}
                />
                <input
                  type="text"
                  className="form-control rounded-pill ps-5 py-2"
                  placeholder="Search by sender name or title..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ ...fieldStyle, fontSize: "13.5px" }}
                />
              </div>

              <button
                className="btn rounded-pill px-3 py-2 d-flex align-items-center gap-2 fw-bold"
                onClick={() => setShowFilters(!showFilters)}
                style={{ ...ghostBtn, fontSize: "13.5px" }}
              >
                <Filter size={15} />
                Filters
              </button>
            </div>

            {showFilters && (
              <div className="row g-3 mb-4 p-3 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <div className="col-md-4">
                  <label className="fw-bold small mb-2 d-block" style={{ color: t.text }}>
                    Request type
                  </label>
                  <select
                    className="form-select rounded-pill"
                    value={selectedType}
                    onChange={(e) => setSelectedType(e.target.value)}
                    style={fieldStyle}
                  >
                    <option>All Types</option>
                    {REQUEST_TYPES.map((rt) => (
                      <option key={rt}>{rt}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="fw-bold small mb-2 d-block" style={{ color: t.text }}>
                    Status
                  </label>
                  <select
                    className="form-select rounded-pill"
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                    style={fieldStyle}
                  >
                    <option>All Status</option>
                    {STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-4 d-flex align-items-end">
                  <button
                    className="btn w-100 rounded-pill fw-bold"
                    style={ghostBtn}
                    onClick={() => {
                      setSelectedType("All Types");
                      setSelectedStatus("All Status");
                      setSearch("");
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              </div>
            )}

            {/* ================= TABLE ================= */}
            <div className="rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}`, overflow: "hidden" }}>
              {loading ? (
                <div className="text-center py-5">
                  <div className="spinner-border" role="status" style={{ color: COLORS.navy, width: "2rem", height: "2rem" }}>
                    <span className="visually-hidden">Loading...</span>
                  </div>
                </div>
              ) : filteredRequests.length === 0 ? (
                <div className="text-center py-5">
                  <ChatSquareTextFill size={36} color={t.textFaint} />
                  <h6 className="fw-bold mt-3 mb-1" style={{ color: t.text }}>
                    No requests found
                  </h6>
                  <small style={{ color: t.textMuted }}>Try adjusting your search or filters.</small>
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table align-middle mb-0">
                    <thead>
                      <tr style={{ background: t.surfaceSoft }}>
                        {["From", "Role", "Type", "Title", "Priority", "Status", "Created", ""].map((h, i) => (
                          <th
                            key={i}
                            className="py-3 fw-bold border-0"
                            style={{ fontSize: "11.5px", letterSpacing: "0.4px", color: t.textMuted }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRequests.map((r) => {
                        const tone = statusTone(r.status);
                        const pTone = priorityTone(r.priority);
                        return (
                          <tr key={r._id} style={{ borderTop: `1px solid ${t.border}` }}>
                            <td className="ps-4 border-0 fw-bold" style={{ fontSize: "13.5px", color: t.text }}>
                              {senderName(r)}
                            </td>
                            <td className="border-0">
                              <span
                                className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1"
                                style={{
                                  background: r.senderRole === "student" ? "rgba(79,70,229,0.14)" : "rgba(14,165,233,0.14)",
                                  color: r.senderRole === "student" ? "#4f46e5" : "#0ea5e9",
                                  fontSize: "10.5px",
                                }}
                              >
                                {r.senderRole === "student" ? <PersonFill size={9} /> : <PersonVideo size={9} />}
                                {senderRoleLabel(r)}
                              </span>
                            </td>
                            <td className="border-0" style={{ fontSize: "13px", color: t.textMuted }}>
                              {r.requestType}
                            </td>
                            <td className="border-0" style={{ fontSize: "13px", color: t.text }}>
                              {r.title}
                            </td>
                            <td className="border-0">
                              <span
                                className="rounded-pill px-3 py-1 fw-bold"
                                style={{ background: pTone.bg, color: pTone.color, fontSize: "10.5px" }}
                              >
                                {r.priority}
                              </span>
                            </td>
                            <td className="border-0">
                              <span
                                className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1"
                                style={{ background: `${tone.color}1f`, color: tone.color, fontSize: "10.5px" }}
                              >
                                <tone.icon size={10} />
                                {r.status}
                              </span>
                            </td>
                            <td className="border-0" style={{ fontSize: "12.5px", color: t.textMuted }}>
                              {formatDate(r.createdAt)}
                            </td>
                            <td className="border-0">
                              <button
                                title="View"
                                className="d-flex align-items-center justify-content-center rounded-circle border-0"
                                style={{ width: "32px", height: "32px", background: "#0ea5e91f", color: "#0ea5e9" }}
                                onClick={() => openView(r)}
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
      </div>

      {/* ================= VIEW / ACTION MODAL ================= */}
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
              background: t.surface,
              width: "100%",
              maxWidth: "520px",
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
              <div className="mb-3">
                {[
                  { label: "From", value: senderName(viewingRequest) },
                  { label: "Role", value: senderRoleLabel(viewingRequest) },
                  { label: "Type", value: viewingRequest.requestType },
                  { label: "Title", value: viewingRequest.title },
                  { label: "Priority", value: viewingRequest.priority },
                  { label: "Created", value: formatDate(viewingRequest.createdAt) },
                ].map((row, i, arr) => (
                  <div
                    key={i}
                    className="d-flex justify-content-between align-items-center py-2"
                    style={{ borderBottom: i < arr.length - 1 ? `1px solid ${t.border}` : "none" }}
                  >
                    <span style={{ fontSize: "12.5px", color: t.textMuted }}>{row.label}</span>
                    <span className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mb-1 fw-bold" style={{ fontSize: "12.5px", color: t.textMuted }}>
                Description
              </div>
              <p style={{ fontSize: "13.5px", color: t.text, whiteSpace: "pre-wrap" }}>
                {viewingRequest.description || "No description provided."}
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

              <label className="fw-bold mb-2 d-block mt-2" style={{ fontSize: "12.5px", color: t.text }}>
                Status
              </label>
              <select
                className="form-select rounded-pill mb-3"
                value={statusDraft}
                onChange={(e) => setStatusDraft(e.target.value)}
                style={fieldStyle}
              >
                {STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>

              <label className="fw-bold mb-2 d-block" style={{ fontSize: "12.5px", color: t.text }}>
                Admin comment
              </label>
              <textarea
                rows="3"
                className="form-control rounded-4 mb-3"
                placeholder="e.g. Your fee increase has been approved from August."
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                style={fieldStyle}
              />

              <div className="d-flex gap-2 mb-2">
                <button
                  className="btn rounded-pill fw-bold border-0 flex-grow-1 d-flex align-items-center justify-content-center gap-2"
                  style={{ background: "#10b981", color: COLORS.white, fontSize: "13px", padding: "10px" }}
                  onClick={() => quickAction("Approved")}
                  disabled={saving}
                >
                  <CheckCircleFill size={14} />
                  Approve
                </button>
                <button
                  className="btn rounded-pill fw-bold border-0 flex-grow-1 d-flex align-items-center justify-content-center gap-2"
                  style={{ background: "#ef4444", color: COLORS.white, fontSize: "13px", padding: "10px" }}
                  onClick={() => quickAction("Rejected")}
                  disabled={saving}
                >
                  <XCircleFill size={14} />
                  Reject
                </button>
              </div>

              <div className="d-flex gap-2">
                <button
                  className="btn rounded-pill fw-bold flex-grow-1 border-0"
                  style={navyBtn}
                  onClick={saveStatus}
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save status & comment"}
                </button>
                <button
                  className="btn rounded-pill fw-bold flex-grow-1"
                  style={ghostBtn}
                  onClick={() => setViewingRequest(null)}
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

export default AdminRequests;
