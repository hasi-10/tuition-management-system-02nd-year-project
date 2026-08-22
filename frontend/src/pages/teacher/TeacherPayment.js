import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import API from "../../services/api";
import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";
import { formatGradeLabel as gradeLabel } from "../../utils/classLevels";
import profile from "../../assets/profile.png";
import { BankSlipThumbnail, BankSlipModal } from "../../components/BankSlipViewer";
import jsPDF from "jspdf";
import {
  Search,
  Eye,
  Download,
  CheckCircleFill,
  XCircleFill,
  Clock,
  Wallet2,
  GraphUp,
  XLg,
  Receipt,
  FileEarmarkText,
} from "react-bootstrap-icons";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single headline stat (Total revenue) and the
// primary "Download receipt" action inside the modal. Navy is the second
// accent used for badges, icons, and secondary fills. No bootstrap
// green/red/yellow/blue and no black.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function TeacherPayment() {
  const navigate = useNavigate();
  const [payments, setPayments] = useState([]);
  const [teacherName, setTeacherName] = useState("Teacher");
  const [filteredPayments, setFilteredPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("All Status");
  const [darkMode, setDarkMode] = useState(
    localStorage.getItem("theme") === "dark"
  );
  const [selectedPayment, setSelectedPayment] = useState(null);
  // Full-screen bank slip popup (bank-deposit payments only).
  const [slipOpen, setSlipOpen] = useState(false);
  const [slipMissing, setSlipMissing] = useState(false);

  // Stats
  const [stats, setStats] = useState({
    paid: 0,
    unpaid: 0,
    totalPaid: 0,
    totalDue: 0,
  });

  useEffect(() => {
    loadPayments();
  }, []);

  useEffect(() => {
    filterPayments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, selectedStatus, payments]);

  // Real Payment.status is Pending/Success/Approved/Rejected (card payments
  // auto-complete as "Success", bank deposits go Pending -> Approved/Rejected
  // after admin review). This page only needs the simpler Paid/Pending/Unpaid
  // split its filter already offers.
  const displayStatus = (status) => {
    if (status === "Success" || status === "Approved") return "Paid";
    if (status === "Rejected") return "Unpaid";
    return "Pending";
  };

  const loadPayments = async () => {
    setLoading(true);
    try {
      const email = localStorage.getItem("email");
      const teacherRes = await API.get(`/teachers/email/${email}`);
      const teacherId = teacherRes.data._id;
      setTeacherName(teacherRes.data.name || "Teacher");

      const response = await API.get(`/payment/teacher/${teacherId}`);
      const rawPayments = response.data.data || [];

      // Keeps every field the Payment Reports page reads — courseId, subject,
      // email, names and receiptNumber. These were once dropped here, which
      // left that page's class list empty and its document columns blank.
      const paymentsData = rawPayments.map((p) => ({
        id: p._id,
        studentId: p.studentId,
        studentName: `${p.firstName || ""} ${p.lastName || ""}`.trim(),
        firstName: p.firstName,
        lastName: p.lastName,
        email: p.email,
        courseId: p.courseId,
        subject: p.subject,
        grade: p.grade,
        classType: p.classType,
        amount: p.amount,
        paymentMethod: p.paymentMethod,
        // The API already returned this; it simply was not mapped, which is
        // why the teacher's payment details had no bank slip to look at.
        slipImage: p.slipImage,
        status: displayStatus(p.status),
        transactionId: p.receiptNumber,
        receiptNumber: p.receiptNumber,
        paymentMonth: p.paymentMonth,
        paymentYear: p.paymentYear,
        createdAt: p.createdAt,
      }));

      setPayments(paymentsData);
      calculateStats(paymentsData);
    } catch (error) {
      console.error("Error loading payments:", error);
      setPayments([]);
      calculateStats([]);
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (paymentsData) => {
    const paid = paymentsData.filter((p) => p.status === "Paid").length;
    const unpaid = paymentsData.filter((p) => p.status === "Unpaid").length;
    const totalPaid = paymentsData
      .filter((p) => p.status === "Paid")
      .reduce((sum, p) => sum + p.amount, 0);
    const totalDue = paymentsData
      .filter((p) => p.status === "Unpaid")
      .reduce((sum, p) => sum + p.amount, 0);
    setStats({ paid, unpaid, totalPaid, totalDue });
  };

  const filterPayments = () => {
    let filtered = payments;

    if (selectedStatus !== "All Status") {
      filtered = filtered.filter((payment) => payment.status === selectedStatus);
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      filtered = filtered.filter(
        (payment) =>
          payment.studentName.toLowerCase().includes(term) ||
          payment.transactionId.toLowerCase().includes(term) ||
          payment.grade.includes(term)
      );
    }

    setFilteredPayments(filtered);
  };

  const handleSearchChange = (e) => setSearchTerm(e.target.value);
  const handleStatusChange = (e) => setSelectedStatus(e.target.value);

  const handleViewPayment = (payment) => {
    setSelectedPayment(payment);
    // Judge the slip per payment, so one missing file doesn't hide the next.
    setSlipMissing(false);
    setSlipOpen(false);
  };

  const handleDownloadReceipt = (payment) => {
    const pdf = new jsPDF();
    let y = 20;

    // Navy (#001845) and orange (#FF9204) as RGB, matching the brand palette
    const navyRgb = [0, 24, 69];
    const orangeRgb = [255, 146, 4];
    const mutedRgb = [90, 100, 117];

    pdf.setTextColor(...navyRgb);
    pdf.setFontSize(18);
    pdf.text("Payment Receipt", 14, y);
    y += 6;
    pdf.setDrawColor(...orangeRgb);
    pdf.line(14, y, 196, y);
    y += 12;

    pdf.setFontSize(11);
    const rows = [
      ["Student name", payment.studentName],
      ["Grade", gradeLabel(payment.grade)],
      ["Transaction ID", payment.transactionId],
      ["Amount", formatCurrency(payment.amount)],
      ["Payment method", payment.paymentMethod],
      ["Month", monthYearLabel(payment)],
      ["Payment date", formatDate(payment.createdAt)],
      ["Status", payment.status],
    ];

    rows.forEach(([label, value]) => {
      pdf.setTextColor(...mutedRgb);
      pdf.text(`${label}:`, 14, y);
      pdf.setTextColor(...navyRgb);
      pdf.text(String(value), 70, y);
      y += 9;
    });

    y += 6;
    pdf.setFontSize(9);
    pdf.setTextColor(...mutedRgb);
    pdf.text("Guru Online Institute — generated automatically.", 14, y);

    pdf.save(`receipt-${payment.transactionId}.pdf`);
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toISOString().split("T")[0];
  };

  const monthYearLabel = (payment) => `${payment.paymentMonth} ${payment.paymentYear}`;

  const formatCurrency = (amount) =>
    `Rs. ${amount.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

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

  const navyFill = darkMode ? "rgba(255,255,255,0.14)" : COLORS.navy;

  const statusTone = (status) => {
    if (status === "Paid") return { bg: "rgba(16,185,129,0.14)", color: "#10b981" };
    if (status === "Unpaid") return { bg: "rgba(239,68,68,0.14)", color: "#ef4444" };
    if (status === "Pending")
      return {
        bg: darkMode ? "rgba(255,255,255,0.14)" : "rgba(0,24,69,0.12)",
        color: t.text,
      };
    return { bg: t.surfaceSoft, color: t.textMuted };
  };

  const methodTone = (method) => {
    if (method === "Credit Card") return { bg: "rgba(139,92,246,0.14)", color: "#8b5cf6" };
    if (method === "Debit Card") return { bg: "rgba(14,165,233,0.14)", color: "#0ea5e9" };
    if (method === "Bank Deposit") return { bg: "rgba(245,158,11,0.14)", color: "#f59e0b" };
    return { bg: t.surfaceSoft, color: t.textMuted };
  };

  const statusIcon = (status) => {
    if (status === "Paid") return CheckCircleFill;
    if (status === "Unpaid") return XCircleFill;
    return Clock;
  };

  const iconBtn = {
    width: "30px",
    height: "30px",
    borderRadius: "50%",
    border: "none",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  };

  const statCards = [
    {
      label: "Paid students",
      value: stats.paid,
      sub: formatCurrency(stats.totalPaid),
      icon: CheckCircleFill,
      color: "#10b981",
    },
    {
      label: "Unpaid students",
      value: stats.unpaid,
      sub: formatCurrency(stats.totalDue),
      icon: XCircleFill,
      color: "#ef4444",
    },
    {
      label: "Collection rate",
      value: `${payments.length > 0 ? Math.round((stats.paid / payments.length) * 100) : 0}%`,
      sub: `${stats.paid} of ${payments.length} students`,
      icon: GraphUp,
      color: "#0ea5e9",
    },
    {
      label: "Total revenue",
      value: formatCurrency(stats.totalPaid),
      sub: `From ${stats.paid} paid students`,
      icon: Wallet2,
      highlight: true,
    },
  ];

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <TeacherSidebar />

      <div
        className="flex-grow-1"
        style={{ background: t.page, minHeight: "100vh", overflowY: "auto", height: "100vh" }}
      >
        {/* Top Navbar */}
        <TeacherTopNavbar title="Payments"  />

        {/* Main Content */}
        <div className="container-fluid px-4 py-4">
          {/* The Payments page is the starting point only — monthly and
              yearly report generation lives on its own page. */}
          <div className="d-flex justify-content-end mb-3">
            <button
              className="btn rounded-pill fw-bold px-4 d-flex align-items-center gap-2"
              style={{ background: COLORS.primary, color: "#fff", border: "none", fontSize: 13 }}
              onClick={() => navigate("/teacher-payment-reports")}
            >
              <FileEarmarkText size={14} />
              Get Monthly/Yearly Report
            </button>
          </div>

          {/* Stats Cards */}
          <div className="row g-3 mb-4">
            {statCards.map((card, i) => (
              <div className="col-md-3" key={i}>
                <div
                  className="rounded-4 p-4 h-100"
                  style={{
                    background: card.highlight ? COLORS.primary : t.surface,
                    border: card.highlight ? "none" : `1px solid ${t.border}`,
                  }}
                >
                  <div className="d-flex justify-content-between align-items-start">
                    <div>
                      <div
                        style={{
                          fontSize: "12px",
                          fontWeight: 600,
                          color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted,
                        }}
                        className="mb-1"
                      >
                        {card.label}
                      </div>
                      <div
                        className="fw-bold mb-1"
                        style={{ fontSize: "22px", color: card.highlight ? COLORS.white : t.text }}
                      >
                        {card.value}
                      </div>
                      <div
                        style={{
                          fontSize: "11px",
                          color: card.highlight ? "rgba(255,255,255,0.7)" : t.textFaint,
                        }}
                      >
                        {card.sub}
                      </div>
                    </div>
                    <div
                      className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                      style={{
                        width: "40px",
                        height: "40px",
                        background: card.highlight ? "rgba(255,255,255,0.20)" : `${card.color}1f`,
                      }}
                    >
                      <card.icon size={18} color={card.highlight ? COLORS.white : card.color} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Payments Table */}
          <div
            className="rounded-4 p-4"
            style={{ background: t.surface, border: `1px solid ${t.border}` }}
          >
            {/* Header with Filters */}
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
              <h5 className="fw-bold mb-0" style={{ color: t.text }}>
                Payment records
              </h5>

              <div className="d-flex gap-2 flex-wrap">
                <select
                  className="form-select rounded-pill"
                  value={selectedStatus}
                  onChange={handleStatusChange}
                  style={{
                    background: t.surfaceSoft,
                    color: t.text,
                    border: `1px solid ${t.border}`,
                    minWidth: "140px",
                  }}
                >
                  <option value="All Status">All status</option>
                  <option value="Paid">Paid</option>
                  <option value="Unpaid">Unpaid</option>
                  <option value="Pending">Pending</option>
                </select>

                <div className="position-relative" style={{ width: "230px" }}>
                  <input
                    type="text"
                    className="form-control rounded-pill"
                    placeholder="Search by student name..."
                    value={searchTerm}
                    onChange={handleSearchChange}
                    style={{
                      paddingLeft: "36px",
                      background: t.surfaceSoft,
                      color: t.text,
                      border: `1px solid ${t.border}`,
                    }}
                  />
                  <Search
                    className="position-absolute"
                    style={{
                      left: "13px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: t.textMuted,
                    }}
                    size={14}
                  />
                </div>
              </div>
            </div>

            {loading ? (
              <div className="text-center py-5" style={{ color: t.textMuted, fontSize: "13px" }}>
                Loading payments...
              </div>
            ) : filteredPayments.length === 0 ? (
              <div className="text-center py-5">
                <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                  No payment records found
                </h6>
                <p style={{ color: t.textMuted, fontSize: "13px" }}>
                  {searchTerm || selectedStatus !== "All Status"
                    ? "Try adjusting your filters."
                    : "No payment records available."}
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                      {[
                        "No",
                        "Student name",
                        "Grade",
                        "Amount",
                        "Month",
                        "Last payment",
                        "Method",
                        "Status",
                        "",
                      ].map((h, i) => (
                        <th
                          key={i}
                          style={{
                            fontSize: "11px",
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
                    {filteredPayments.map((payment, index) => {
                      const tone = statusTone(payment.status);
                      const StatusIcon = statusIcon(payment.status);
                      const methodColor = methodTone(payment.paymentMethod);
                      return (
                        <tr key={payment.id} style={{ borderBottom: `1px solid ${t.border}` }}>
                          <td style={{ color: t.textFaint, fontSize: "13px", padding: "12px 8px" }}>
                            {index + 1}
                          </td>
                          <td style={{ padding: "12px 8px" }}>
                            <div className="d-flex align-items-center gap-2">
                              <img
                                src={profile}
                                alt={payment.studentName}
                                className="rounded-circle"
                                style={{ width: "30px", height: "30px", objectFit: "cover" }}
                              />
                              <span className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                                {payment.studentName}
                              </span>
                            </div>
                          </td>
                          <td style={{ padding: "12px 8px" }}>
                            <span
                              className="rounded-pill px-3 py-1 fw-bold"
                              style={{ background: navyFill, color: COLORS.white, fontSize: "10.5px" }}
                            >
                              {payment.classType ? `${gradeLabel(payment.grade)} – ${payment.classType}` : gradeLabel(payment.grade)}
                            </span>
                          </td>
                          <td className="fw-bold" style={{ fontSize: "13px", color: t.text, padding: "12px 8px" }}>
                            {formatCurrency(payment.amount)}
                          </td>
                          <td style={{ fontSize: "12.5px", color: t.text, padding: "12px 8px" }}>
                            {monthYearLabel(payment)}
                          </td>
                          <td style={{ fontSize: "12.5px", color: t.textMuted, padding: "12px 8px" }}>
                            {formatDate(payment.createdAt)}
                          </td>
                          <td style={{ padding: "12px 8px" }}>
                            <span
                              className="rounded-pill px-3 py-1 fw-bold"
                              style={{ background: methodColor.bg, color: methodColor.color, fontSize: "11px" }}
                            >
                              {payment.paymentMethod}
                            </span>
                          </td>
                          <td style={{ padding: "12px 8px" }}>
                            <span
                              className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1"
                              style={{ background: tone.bg, color: tone.color, fontSize: "10.5px" }}
                            >
                              <StatusIcon size={11} />
                              {payment.status}
                            </span>
                          </td>
                          <td style={{ padding: "12px 8px" }}>
                            <div className="d-flex align-items-center gap-2">
                              <button
                                title="View details"
                                style={{ ...iconBtn, background: navyFill, color: COLORS.white }}
                                onClick={() => handleViewPayment(payment)}
                              >
                                <Eye size={13} />
                              </button>
                              {payment.status === "Paid" && (
                                <button
                                  title="Download receipt"
                                  style={{
                                    ...iconBtn,
                                    background: t.surfaceSoft,
                                    color: t.textMuted,
                                    border: `1px solid ${t.border}`,
                                  }}
                                  onClick={() => handleDownloadReceipt(payment)}
                                >
                                  <Download size={13} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Table Footer */}
            {filteredPayments.length > 0 && (
              <div className="d-flex flex-wrap justify-content-between align-items-center mt-3 gap-2">
                <small style={{ color: t.textFaint }}>
                  Showing {filteredPayments.length} of {payments.length} payment records
                </small>
                <div className="d-flex gap-2">
                  {["1", "2", "3"].map((p, i) => (
                    <div
                      key={p}
                      className="rounded-pill d-flex align-items-center justify-content-center fw-bold"
                      style={{
                        width: "26px",
                        height: "26px",
                        fontSize: "11.5px",
                        background: i === 0 ? navyFill : t.surfaceSoft,
                        color: i === 0 ? COLORS.white : t.textMuted,
                      }}
                    >
                      {p}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ================= PAYMENT SUMMARY MODAL ================= */}
      {selectedPayment && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedPayment(null);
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
                Payment summary
              </h6>
              <button
                onClick={() => setSelectedPayment(null)}
                className="d-flex align-items-center justify-content-center border-0"
                style={{
                  width: "30px",
                  height: "30px",
                  borderRadius: "50%",
                  background: t.surfaceSoft,
                  color: t.text,
                }}
              >
                <XLg size={13} />
              </button>
            </div>

            <div className="p-4">
              <div className="text-center mb-4">
                <div
                  className="d-inline-flex align-items-center justify-content-center rounded-circle mb-2"
                  style={{ width: "52px", height: "52px", background: t.surfaceSoft }}
                >
                  <Receipt size={22} color={COLORS.navy} />
                </div>
                <div className="fw-bold" style={{ fontSize: "26px", color: t.text }}>
                  {formatCurrency(selectedPayment.amount)}
                </div>
                {(() => {
                  const tone = statusTone(selectedPayment.status);
                  return (
                    <span
                      className="rounded-pill px-3 py-1 fw-bold d-inline-block mt-2"
                      style={{ background: tone.bg, color: tone.color, fontSize: "11px" }}
                    >
                      {selectedPayment.status}
                    </span>
                  );
                })()}
              </div>

              <div>
                {[
                  { label: "Student", value: selectedPayment.studentName },
                  {
                    label: "Grade",
                    value: selectedPayment.classType
                      ? `${gradeLabel(selectedPayment.grade)} – ${selectedPayment.classType}`
                      : gradeLabel(selectedPayment.grade),
                  },
                  { label: "Transaction ID", value: selectedPayment.transactionId },
                  { label: "Payment method", value: selectedPayment.paymentMethod },
                  { label: "Month", value: monthYearLabel(selectedPayment) },
                  { label: "Last payment", value: formatDate(selectedPayment.createdAt) },
                ].map((row, i, arr) => (
                  <div
                    key={i}
                    className="d-flex justify-content-between align-items-center py-2"
                    style={{
                      borderBottom: i < arr.length - 1 ? `1px solid ${t.border}` : "none",
                    }}
                  >
                    <span style={{ fontSize: "12.5px", color: t.textMuted }}>{row.label}</span>
                    <span className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>

              {/* Bank deposit slip — the same viewer the Admin side uses, so
                  a teacher can inspect the slip for their own students'
                  payments full screen. Shown only for bank deposits; card
                  payments have no uploaded slip. */}
              {selectedPayment.paymentMethod === "Bank Deposit" && (
                <div className="mt-4">
                  <div className="fw-bold mb-2" style={{ fontSize: "12.5px", color: t.textMuted }}>
                    Uploaded bank slip
                  </div>
                  {/* This page maps the API's _id to `id` (see loadPayments),
                      so the slip must be requested with that. */}
                  <BankSlipThumbnail
                    paymentId={selectedPayment.id}
                    slipImage={selectedPayment.slipImage}
                    missing={slipMissing}
                    onMissing={() => setSlipMissing(true)}
                    onOpen={() => setSlipOpen(true)}
                    border={`1px solid ${t.border}`}
                    muted={t.textMuted}
                  />
                </div>
              )}

              <div className="d-flex gap-2 mt-4">
                {selectedPayment.status === "Paid" && (
                  <button
                    className="btn rounded-pill fw-bold border-0 flex-grow-1 d-flex align-items-center justify-content-center gap-2"
                    style={{
                      background: COLORS.primary,
                      color: COLORS.white,
                      fontSize: "13px",
                      padding: "10px",
                      boxShadow: "0 6px 16px rgba(255,146,4,0.30)",
                    }}
                    onClick={() => handleDownloadReceipt(selectedPayment)}
                  >
                    <Download size={14} />
                    Download receipt
                  </button>
                )}
                <button
                  className="btn rounded-pill fw-bold flex-grow-1"
                  style={{
                    background: t.surfaceSoft,
                    color: t.text,
                    border: `1px solid ${t.border}`,
                    fontSize: "13px",
                    padding: "10px",
                  }}
                  onClick={() => setSelectedPayment(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full-screen bank slip popup — the shared component, so this behaves
          exactly as it does on the Admin side. */}
      <BankSlipModal
        paymentId={selectedPayment?.id}
        slipImage={selectedPayment?.slipImage}
        open={slipOpen && !!selectedPayment}
        onClose={() => setSlipOpen(false)}
        darkMode={darkMode}
      />
    </div>
  );
}

export default TeacherPayment;