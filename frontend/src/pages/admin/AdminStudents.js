import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import API from "../../services/api";

import {
  Search,
  CheckCircleFill,
  HourglassSplit,
  PeopleFill,
  PersonCheckFill,
  MortarboardFill,
  CreditCardFill,
  EnvelopeFill,
  TelephoneFill,
  CalendarFill,
  GeoAltFill,
  BookFill,
  BarChartFill,
  PencilFill,
  TrashFill,
  XLg,
} from "react-bootstrap-icons";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import { formatGradeLabel } from "../../utils/classLevels";
import { getPaymentStatusBadge, formatStatusDate, PAYMENT_STATUSES } from "../../utils/paymentStatus";
import { studentPhotoUrl } from "../../utils/fileUrls";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single headline stat (Total students) and
// the active grade filter pill. Navy is the real second accent — avatar
// circles, status pill, detail cards, action button — using opacity
// tiers instead of semantic colors. No bootstrap blue/green/amber/red,
// and no black.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function AdminStudents() {
  const [darkMode, setDarkMode] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedGrade, setSelectedGrade] = useState("All Grades");
  // Honours a filter passed in from the Dashboard's Active / Expired /
  // Pending cards, so clicking one arrives with that filter already applied.
  const location = useLocation();
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState(
    location.state?.paymentStatus || "All"
  );
  const [students, setStudents] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editAddress, setEditAddress] = useState("");
  const [editAttendance, setEditAttendance] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      const res = await API.get("/admin/students");
      console.log(res.data);
      setStudents(res.data);
    } catch (err) {
      console.log(err);
    }
  };

  const openEdit = (student) => {
    setEditAddress(student.address || "");
    setEditAttendance(student.attendance ?? "");
    setEditing(true);
  };

  const saveEdit = async (id) => {
    setSaving(true);
    try {
      await API.put(`/admin/students/${id}`, {
        address: editAddress,
        attendance: Number(editAttendance) || 0,
      });
      await fetchStudents();
      setEditing(false);
    } catch (err) {
      console.log(err);
      alert("Failed to save student details.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (student) => {
    if (!window.confirm(`Delete ${student.fullName}? This cannot be undone.`)) return;
    try {
      await API.delete(`/admin/students/${student._id}`);
      setSelectedId(null);
      await fetchStudents();
    } catch (err) {
      console.log(err);
      alert("Failed to delete student.");
    }
  };

  const grades = ["All Grades", ...new Set(students.map((s) => s.grade).filter(Boolean))];

  const filteredStudents = students.filter((student) => {
    const matchesSearch =
      (student.fullName || "").toLowerCase().includes(search.toLowerCase()) ||
      (student.grade || "").toLowerCase().includes(search.toLowerCase());
    const matchesGrade = selectedGrade === "All Grades" || student.grade === selectedGrade;
    const matchesPaymentStatus =
      selectedPaymentStatus === "All" || student.paymentStatus === selectedPaymentStatus;
    return matchesSearch && matchesGrade && matchesPaymentStatus;
  });

  // keep a valid selection as the list/filters change; default to the first row
  useEffect(() => {
    if (filteredStudents.length === 0) {
      setSelectedId(null);
      return;
    }
    const stillVisible = filteredStudents.some((s) => s._id === selectedId);
    if (!stillVisible) {
      setSelectedId(filteredStudents[0]._id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredStudents.length, search, selectedGrade, selectedPaymentStatus]);

  const selectedStudent = filteredStudents.find((s) => s._id === selectedId) || null;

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
  const primaryBtn = { background: COLORS.primary, color: COLORS.white, border: "none" };
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };

  // payment status gets its own accent color so Active/Expired/Pending read at a glance —
  // the same 4-state vocabulary the Payment Access Service derives everywhere else.
  const statusTone = (status) => {
    if (status === "Active") return { color: "#10b981", icon: CheckCircleFill };
    if (status === "Pending Verification") return { color: "#f59e0b", icon: HourglassSplit };
    if (status === "Rejected") return { color: "#6c757d", icon: XLg };
    return { color: "#ef4444", icon: XLg };
  };

  const statCards = [
    { label: "Total students", value: students.length || 0, trend: "+15 this month", icon: PeopleFill, highlight: true },
    {
      label: "Active students",
      value: students.filter((s) => s.paymentStatus === "Active").length,
      trend: "Payments up to date",
      icon: PersonCheckFill,
      color: "#10b981",
    },
    {
      label: "Expired payments",
      value: students.filter((s) => s.paymentStatus === "Expired").length,
      trend: "Access restricted",
      icon: MortarboardFill,
      color: "#ef4444",
    },
    {
      label: "Pending verification",
      value: students.filter((s) => s.paymentStatus === "Pending Verification").length,
      trend: "Awaiting admin review",
      icon: CreditCardFill,
      color: "#f59e0b",
    },
  ];

  const initialsOf = (name) =>
    (name || "")
      .split(" ")
      .map((word) => word[0])
      .join("")
      .substring(0, 2)
      .toUpperCase();

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div className="col" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Manage students" subtitle="Manage all registered students" />

          <div className="container-fluid p-4">
            {/* ================= SUMMARY CARDS ================= */}
            <div className="row g-4 mb-4">
              {statCards.map((card, i) => (
                <div className="col-md-6 col-xl-3" key={i}>
                  <div
                    className="rounded-4 h-100 p-4"
                    style={{
                      background: card.highlight ? COLORS.primary : t.surface,
                      border: card.highlight ? "none" : `1px solid ${t.border}`,
                    }}
                  >
                    <div className="d-flex justify-content-between align-items-start">
                      <div>
                        <div
                          style={{ fontSize: "12px", fontWeight: 600, color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted }}
                          className="mb-2"
                        >
                          {card.label}
                        </div>
                        <h3 className="fw-bold mb-2" style={{ color: card.highlight ? COLORS.white : t.text }}>
                          {card.value}
                        </h3>
                        <div style={{ fontSize: "11.5px", fontWeight: 600, color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted }}>
                          {card.trend}
                        </div>
                      </div>
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                        style={{
                          width: "52px",
                          height: "52px",
                          background: card.highlight ? "rgba(255,255,255,0.20)" : `${card.color}1f`,
                        }}
                      >
                        <card.icon size={22} color={card.highlight ? COLORS.white : card.color} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ================= SPLIT VIEW: LIST + DETAIL ================= */}
            <div
              className="rounded-4 row g-0"
              style={{ background: t.surface, border: `1px solid ${t.border}`, overflow: "hidden", minHeight: "520px" }}
            >
              {/* ---- LEFT: search, grade filter, compact list ---- */}
              <div className="col-lg-4" style={{ borderRight: `1px solid ${t.border}` }}>
                <div className="p-3 pb-2">
                  <div className="position-relative">
                    <Search
                      className="position-absolute"
                      size={14}
                      style={{ top: "50%", left: "16px", transform: "translateY(-50%)", color: t.textMuted }}
                    />
                    <input
                      type="text"
                      className="form-control rounded-pill ps-5 py-2"
                      placeholder="Search students..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      style={{ ...fieldStyle, fontSize: "12.5px" }}
                    />
                  </div>
                </div>

                <div className="d-flex flex-nowrap gap-2 px-3 pb-3" style={{ overflowX: "auto" }}>
                  {grades.map((grade) => {
                    const active = selectedGrade === grade;
                    return (
                      <button
                        key={grade}
                        className="btn rounded-pill fw-bold border-0 flex-shrink-0"
                        style={{ fontSize: "11px", padding: "6px 14px", ...(active ? primaryBtn : ghostBtn) }}
                        onClick={() => setSelectedGrade(grade)}
                      >
                        {grade}
                      </button>
                    );
                  })}
                </div>

                {/* Payment status filter — Active / Expired / Pending Verification / Rejected */}
                <div className="d-flex flex-nowrap gap-2 px-3 pb-3" style={{ overflowX: "auto" }}>
                  {["All", ...PAYMENT_STATUSES].map((status) => {
                    const active = selectedPaymentStatus === status;
                    return (
                      <button
                        key={status}
                        className="btn rounded-pill fw-bold border-0 flex-shrink-0"
                        style={{ fontSize: "11px", padding: "6px 14px", ...(active ? primaryBtn : ghostBtn) }}
                        onClick={() => setSelectedPaymentStatus(status)}
                      >
                        {status === "All" ? "All payments" : getPaymentStatusBadge(status).emoji + " " + status}
                      </button>
                    );
                  })}
                </div>

                <div style={{ maxHeight: "440px", overflowY: "auto" }}>
                  {filteredStudents.length === 0 ? (
                    <div className="text-center py-5">
                      <PeopleFill size={32} color={t.textFaint} className="mb-2" />
                      <div style={{ fontSize: "12.5px", color: t.textMuted }}>No students found.</div>
                    </div>
                  ) : (
                    filteredStudents.map((student) => {
                      const active = student._id === selectedId;
                      const tone = statusTone(student.paymentStatus);
                      return (
                        <div
                          key={student._id}
                          className="d-flex align-items-center gap-2 px-3 py-3"
                          style={{
                            cursor: "pointer",
                            borderTop: `1px solid ${t.border}`,
                            borderLeft: active ? `3px solid ${COLORS.primary}` : "3px solid transparent",
                            background: active ? (darkMode ? "rgba(255,255,255,0.08)" : "rgba(0,24,69,0.05)") : "transparent",
                          }}
                          onClick={() => setSelectedId(student._id)}
                        >
                          <div
                            className="rounded-circle d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                            style={{ width: "36px", height: "36px", background: COLORS.navy, color: COLORS.white, fontSize: "11.5px" }}
                          >
                            {initialsOf(student.fullName)}
                          </div>
                          <div className="flex-grow-1" style={{ minWidth: 0 }}>
                            <div className="fw-bold text-truncate" style={{ fontSize: "12.5px", color: t.text }}>
                              {student.fullName}
                            </div>
                            <div style={{ fontSize: "10.5px", color: t.textMuted }}>{student.grade}</div>
                          </div>
                          <div
                            className="rounded-circle flex-shrink-0"
                            style={{ width: "7px", height: "7px", background: tone.color }}
                            title={student.paymentStatus}
                          />
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* ---- RIGHT: detail panel for the selected student ---- */}
              <div className="col-lg-8 p-4" style={{ maxHeight: "600px", overflowY: "auto" }}>
                {!selectedStudent ? (
                  <div className="h-100 d-flex flex-column align-items-center justify-content-center py-5">
                    <PeopleFill size={40} color={t.textFaint} className="mb-3" />
                    <div style={{ fontSize: "13px", color: t.textMuted }}>Select a student to see their details.</div>
                  </div>
                ) : (
                  (() => {
                    return (
                      <>
                        {/* ---- Profile header ---- */}
                        <div className="text-center mb-4">
                          {studentPhotoUrl(selectedStudent) ? (
                            <img
                              src={studentPhotoUrl(selectedStudent)}
                              alt={selectedStudent.fullName}
                              className="rounded-circle mb-3"
                              style={{ width: "104px", height: "104px", objectFit: "cover", border: `3px solid ${COLORS.primary}` }}
                            />
                          ) : (
                            <div
                              className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold mb-3"
                              style={{
                                width: "104px",
                                height: "104px",
                                background: COLORS.navy,
                                color: COLORS.white,
                                fontSize: "30px",
                                border: `3px solid ${COLORS.primary}`,
                              }}
                            >
                              {initialsOf(selectedStudent.fullName)}
                            </div>
                          )}
                          <h4 className="fw-bold mb-1" style={{ color: t.text }}>
                            {selectedStudent.fullName}
                          </h4>
                          <div className="mb-2" style={{ fontSize: "13.5px", color: t.textMuted }}>
                            {selectedStudent.grade ? formatGradeLabel(selectedStudent.grade) : "No grade assigned"}
                          </div>

                          <div className="d-flex justify-content-center flex-wrap gap-3 mb-3">
                            <div className="d-flex align-items-center gap-2" style={{ fontSize: "12.5px", color: t.textMuted }}>
                              <EnvelopeFill size={13} color={COLORS.primary} />
                              {selectedStudent.email || "—"}
                            </div>
                            <div className="d-flex align-items-center gap-2" style={{ fontSize: "12.5px", color: t.textMuted }}>
                              <TelephoneFill size={13} color={COLORS.primary} />
                              {selectedStudent.phone || "—"}
                            </div>
                          </div>

                          <span className={getPaymentStatusBadge(selectedStudent.paymentStatus).badgeClass} style={{ fontSize: "11px" }}>
                            {getPaymentStatusBadge(selectedStudent.paymentStatus).label}
                          </span>
                        </div>

                        {/* ---- Personal information ---- */}
                        <div className="rounded-4 p-4 mb-3" style={{ background: t.surfaceSoft }}>
                          <h6 className="fw-bold d-flex align-items-center gap-2 mb-3" style={{ color: t.text }}>
                            <PeopleFill size={15} color="#0ea5e9" />
                            Personal information
                          </h6>
                          <div className="row g-3">
                            <div className="col-md-6">
                              <div className="d-flex align-items-center gap-2 mb-1" style={{ fontSize: "10.5px", color: t.textMuted }}>
                                <PeopleFill size={12} />
                                Full name
                              </div>
                              <div className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                                {selectedStudent.fullName}
                              </div>
                            </div>
                            <div className="col-md-6">
                              <div className="d-flex align-items-center gap-2 mb-1" style={{ fontSize: "10.5px", color: t.textMuted }}>
                                <EnvelopeFill size={12} />
                                Email address
                              </div>
                              <div className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                                {selectedStudent.email || "—"}
                              </div>
                            </div>
                            <div className="col-md-6">
                              <div className="d-flex align-items-center gap-2 mb-1" style={{ fontSize: "10.5px", color: t.textMuted }}>
                                <TelephoneFill size={12} />
                                Phone number
                              </div>
                              <div className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                                {selectedStudent.phone || "—"}
                              </div>
                            </div>
                            <div className="col-md-6">
                              <div className="d-flex align-items-center gap-2 mb-1" style={{ fontSize: "10.5px", color: t.textMuted }}>
                                <CalendarFill size={12} />
                                Joined
                              </div>
                              <div className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                                {selectedStudent.createdAt
                                  ? new Date(selectedStudent.createdAt).toLocaleDateString()
                                  : "—"}
                              </div>
                            </div>
                            <div className="col-md-12">
                              <div className="d-flex align-items-center gap-2 mb-1" style={{ fontSize: "10.5px", color: t.textMuted }}>
                                <GeoAltFill size={12} />
                                Address
                              </div>
                              <div className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                                {selectedStudent.address || "—"}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* ---- Academic information ---- */}
                        <div className="rounded-4 p-4 mb-4" style={{ background: t.surfaceSoft }}>
                          <h6 className="fw-bold d-flex align-items-center gap-2 mb-3" style={{ color: t.text }}>
                            <MortarboardFill size={15} color="#4f46e5" />
                            Academic information
                          </h6>
                          <div className="row g-3 mb-3">
                            <div className="col-md-6">
                              <div style={{ fontSize: "10.5px", color: t.textMuted }} className="mb-1">
                                Grade
                              </div>
                              <span
                                className="rounded-pill px-3 py-1 fw-bold"
                                style={{ background: "#4f46e51f", color: "#4f46e5", fontSize: "12px" }}
                              >
                                {selectedStudent.grade ? formatGradeLabel(selectedStudent.grade) : "Not assigned"}
                              </span>
                            </div>
                            <div className="col-md-6">
                              <div style={{ fontSize: "10.5px", color: t.textMuted }} className="mb-1">
                                Payment status
                              </div>
                              <span className={getPaymentStatusBadge(selectedStudent.paymentStatus).badgeClass} style={{ fontSize: "12px" }}>
                                {getPaymentStatusBadge(selectedStudent.paymentStatus).label}
                              </span>
                              {selectedStudent.paymentExpiryDate && (
                                <div className="mt-1" style={{ fontSize: "11px", color: t.textMuted }}>
                                  {selectedStudent.paymentStatus === "Active" ? "Valid until: " : "Expired on: "}
                                  {formatStatusDate(selectedStudent.paymentExpiryDate)}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="mb-3">
                            <div className="d-flex align-items-center gap-2 mb-2" style={{ fontSize: "10.5px", color: t.textMuted }}>
                              <BookFill size={12} />
                              Enrolled subjects
                            </div>
                            <div className="d-flex flex-wrap gap-2">
                              {selectedStudent.subjects && selectedStudent.subjects.length > 0 ? (
                                selectedStudent.subjects.map((subject) => (
                                  <span
                                    key={subject}
                                    className="rounded-pill px-3 py-1 fw-bold"
                                    style={{ background: "#0ea5e91f", color: "#0ea5e9", fontSize: "11.5px" }}
                                  >
                                    {subject}
                                  </span>
                                ))
                              ) : (
                                <span style={{ fontSize: "12.5px", color: t.textFaint }}>No subjects enrolled yet.</span>
                              )}
                            </div>
                          </div>

                          <div>
                            <div className="d-flex align-items-center gap-2 mb-1" style={{ fontSize: "10.5px", color: t.textMuted }}>
                              <BarChartFill size={12} />
                              Attendance
                            </div>
                            <h4 className="fw-bold mb-0" style={{ color: "#10b981" }}>
                              {selectedStudent.attendance ?? 0}%
                            </h4>
                          </div>
                        </div>

                        <div className="d-flex gap-2">
                          <button
                            className="btn rounded-pill fw-bold border-0 flex-grow-1 d-flex align-items-center justify-content-center gap-2"
                            style={{ background: COLORS.navy, color: COLORS.white, fontSize: "13px", padding: "10px" }}
                            onClick={() => openEdit(selectedStudent)}
                          >
                            <PencilFill size={13} />
                            Edit address & attendance
                          </button>
                          <button
                            className="btn rounded-pill fw-bold border-0 d-flex align-items-center justify-content-center gap-2"
                            style={{ background: "#ef44441f", color: "#ef4444", fontSize: "13px", padding: "10px 18px" }}
                            onClick={() => handleDelete(selectedStudent)}
                          >
                            <TrashFill size={13} />
                            Delete
                          </button>
                        </div>
                      </>
                    );
                  })()
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================= EDIT ADDRESS & ATTENDANCE MODAL ================= */}
      {editing && selectedStudent && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditing(false);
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
              maxWidth: "420px",
              boxShadow: "0 20px 50px rgba(0,24,69,0.25)",
              overflow: "hidden",
            }}
          >
            <div
              className="d-flex justify-content-between align-items-center px-4 py-3"
              style={{ borderBottom: `1px solid ${t.border}` }}
            >
              <h6 className="fw-bold mb-0" style={{ color: t.text }}>
                Edit {selectedStudent.fullName}
              </h6>
              <button
                onClick={() => setEditing(false)}
                className="d-flex align-items-center justify-content-center border-0"
                style={{ width: "30px", height: "30px", borderRadius: "50%", background: t.surfaceSoft, color: t.text }}
              >
                <XLg size={13} />
              </button>
            </div>

            <div className="p-4">
              <label className="fw-bold small mb-2 d-block" style={{ color: t.text }}>
                Address
              </label>
              <textarea
                className="form-control rounded-3 mb-3"
                rows={2}
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                style={fieldStyle}
              />

              <label className="fw-bold small mb-2 d-block" style={{ color: t.text }}>
                Attendance (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                className="form-control rounded-pill mb-4"
                value={editAttendance}
                onChange={(e) => setEditAttendance(e.target.value)}
                style={fieldStyle}
              />

              <div className="d-flex gap-2">
                <button
                  className="btn rounded-pill fw-bold flex-grow-1"
                  style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}`, fontSize: "13px", padding: "10px" }}
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </button>
                <button
                  className="btn rounded-pill fw-bold border-0 flex-grow-1"
                  style={{ background: COLORS.primary, color: COLORS.white, fontSize: "13px", padding: "10px" }}
                  onClick={() => saveEdit(selectedStudent._id)}
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminStudents;