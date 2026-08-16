import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  Search,
  EyeFill,
  CurrencyDollar,
  HourglassSplit,
  CheckCircleFill,
  XCircleFill,
  ChevronDown,
  ChevronUp,
  Download,
  Filter,
  ArrowClockwise,
  ArrowUpRight,
  XLg,
  ReceiptCutoff,
  FileEarmarkText,
} from "react-bootstrap-icons";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import slip from "../../assets/payment-slip.jpg";
import { BankSlipThumbnail, BankSlipModal } from "../../components/BankSlipViewer";
import API from "../../services/api";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single headline stat (Total income). Navy is
// the real second accent — status/method badges, sortable headers, the
// Approve button, pagination — no bootstrap warning/success/danger/info,
// and no black. All status/method distinctions are made with icons and
// navy opacity tiers instead of semantic colors.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function AdminPayments() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [search, setSearch] = useState("");
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState("All Status");
  const [selectedGrade, setSelectedGrade] = useState("All Grades");
  const [selectedMethod, setSelectedMethod] = useState("All Methods");
  const [sortField, setSortField] = useState("createdAt");
  const [sortDirection, setSortDirection] = useState("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [showFilters, setShowFilters] = useState(false);
  const [viewingPayment, setViewingPayment] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  // Full-size bank-slip lightbox. Holds the image URL, or null when closed.
  const [zoomedSlip, setZoomedSlip] = useState(null);
  // True once the slip image 404s, so the panel can say the file is gone
  // instead of rendering a broken image. Reset whenever a different payment is
  // opened, otherwise one missing slip would hide every later one.
  const [slipMissing, setSlipMissing] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      // Uses the shared API instance so the admin's JWT is attached — this
      // route is now admin-only. Raw axios sent no Authorization header.
      const res = await API.get("/payment");
      setPayments(res.data);
    } catch (err) {
      console.log(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadPayments();
  }, [loadPayments]);

  // Escape handling lives inside BankSlipModal, so it stays consistent
  // wherever that component is used.

  const approvePayment = async (id) => {
    if (!window.confirm("Are you sure you want to approve this payment?")) return false;
    try {
      await axios.put(`http://localhost:5000/api/payment/approve/${id}`);
      await loadPayments();
      alert("Payment approved successfully!");
      return true;
    } catch (err) {
      console.log(err);
      alert("Failed to approve payment.");
      return false;
    }
  };

  const rejectPayment = async (id) => {
    if (!window.confirm("Are you sure you want to reject this payment?")) return false;
    try {
      await axios.put(`http://localhost:5000/api/payment/reject/${id}`);
      await loadPayments();
      alert("Payment rejected!");
      return true;
    } catch (err) {
      console.log(err);
      alert("Failed to reject payment.");
      return false;
    }
  };

  const viewPayment = async (id) => {
    setLoadingDetails(true);
    // Clear any previous "file missing" state so it is judged per payment.
    setSlipMissing(false);
    try {
      const res = await axios.get(`http://localhost:5000/api/payment/details/${id}`);
      setViewingPayment(res.data);
    } catch (err) {
      console.log(err);
      alert("Failed to load payment details.");
    } finally {
      setLoadingDetails(false);
    }
  };

  // Statistics calculations
  const stats = useMemo(() => {
    const totalIncome = payments.reduce((sum, p) => sum + p.amount, 0);
    const pending = payments.filter((p) => p.status === "Pending").length;
    const approved = payments.filter((p) => p.status === "Approved" || p.status === "Success").length;
    const rejected = payments.filter((p) => p.status === "Rejected").length;
    const thisMonth = payments.filter((p) => {
      const date = new Date(p.createdAt);
      const now = new Date();
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    });
    const thisMonthIncome = thisMonth.reduce((sum, p) => sum + p.amount, 0);
    const lastMonth = payments.filter((p) => {
      const date = new Date(p.createdAt);
      const now = new Date();
      return date.getMonth() === now.getMonth() - 1 && date.getFullYear() === now.getFullYear();
    });
    const lastMonthIncome = lastMonth.reduce((sum, p) => sum + p.amount, 0);
    const growthRate = lastMonthIncome > 0 ? ((thisMonthIncome - lastMonthIncome) / lastMonthIncome) * 100 : 0;

    return {
      totalIncome,
      pending,
      approved,
      rejected,
      thisMonthIncome,
      growthRate: growthRate.toFixed(1),
    };
  }, [payments]);

  // Filtered and sorted payments
  const filteredPayments = useMemo(() => {
    let filtered = payments.filter((payment) => {
      const fullName = `${payment.firstName} ${payment.lastName}`.toLowerCase();
      const searchTerm = search.toLowerCase();
      const matchesSearch =
        fullName.includes(searchTerm) || (payment.receiptNumber || "").toLowerCase().includes(searchTerm);

      const matchesStatus = selectedStatus === "All Status" || payment.status === selectedStatus;
      const matchesGrade = selectedGrade === "All Grades" || payment.grade === selectedGrade;
      const matchesMethod = selectedMethod === "All Methods" || payment.paymentMethod === selectedMethod;

      return matchesSearch && matchesStatus && matchesGrade && matchesMethod;
    });

    filtered.sort((a, b) => {
      let aVal = a[sortField];
      let bVal = b[sortField];

      if (sortField === "amount" || sortField === "grade") {
        aVal = parseInt(aVal);
        bVal = parseInt(bVal);
      }

      if (sortField === "createdAt") {
        aVal = new Date(aVal);
        bVal = new Date(bVal);
      }

      if (aVal < bVal) return sortDirection === "asc" ? -1 : 1;
      if (aVal > bVal) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });

    return filtered;
  }, [payments, search, selectedStatus, selectedGrade, selectedMethod, sortField, sortDirection]);

  // Pagination
  const totalItems = filteredPayments.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentItems = filteredPayments.slice(startIndex, endIndex);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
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

  const primaryBtn = {
    background: COLORS.primary,
    color: COLORS.white,
    border: "none",
    boxShadow: "0 6px 16px rgba(255,146,4,0.30)",
  };

  const navyBtn = { background: darkMode ? "rgba(255,255,255,0.12)" : COLORS.navy, color: COLORS.white, border: "none" };
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };

  // status gets its own accent color so Pending/Success/Approved/Rejected read at a glance.
  // Success (card, auto-completed) and Approved (bank deposit, admin-approved) are both
  // "student has access" outcomes, so they share the same green tone.
  const statusTone = (status) => {
    if (status === "Success" || status === "Approved") {
      return { color: "#10b981", icon: CheckCircleFill };
    }
    if (status === "Rejected") {
      return { color: "#ef4444", icon: XCircleFill };
    }
    return { color: "#f59e0b", icon: HourglassSplit };
  };

  const StatCard = ({ icon: Icon, title, value, subtitle, highlight }) => (
    <div
      className="rounded-4 h-100 p-4"
      style={{
        background: highlight ? COLORS.primary : t.surface,
        border: highlight ? "none" : `1px solid ${t.border}`,
      }}
    >
      <div className="d-flex justify-content-between align-items-start">
        <div>
          <h6
            className="text-uppercase fw-bold mb-2"
            style={{
              fontSize: "11px",
              letterSpacing: "0.6px",
              color: highlight ? "rgba(255,255,255,0.85)" : t.textMuted,
            }}
          >
            {title}
          </h6>
          <h3 className="fw-bold mb-2" style={{ color: highlight ? COLORS.white : t.text }}>
            {value}
          </h3>
          <div
            className="d-flex align-items-center gap-1 fw-bold"
            style={{ fontSize: "11.5px", color: highlight ? "rgba(255,255,255,0.85)" : t.textMuted }}
          >
            {subtitle}
          </div>
        </div>
        <div
          className="rounded-circle d-flex justify-content-center align-items-center flex-shrink-0"
          style={{
            width: "52px",
            height: "52px",
            background: highlight ? "rgba(255,255,255,0.20)" : t.surfaceSoft,
          }}
        >
          <Icon size={22} color={highlight ? COLORS.white : COLORS.navy} />
        </div>
      </div>
    </div>
  );

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />
        <div className="col" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Payments" subtitle="Manage student payments" />

          <div className="container-fluid p-4">
            {/* ================= STATISTICS CARDS ================= */}
            <div className="row g-4 mb-4">
              <div className="col-md-6 col-xl-3">
                <StatCard
                  icon={CurrencyDollar}
                  title="Total income"
                  value={`Rs. ${stats.totalIncome.toLocaleString()}`}
                  subtitle={
                    <>
                      <ArrowUpRight size={12} />
                      {Math.abs(stats.growthRate)}% this month
                    </>
                  }
                  highlight
                />
              </div>
              <div className="col-md-6 col-xl-3">
                <StatCard
                  icon={HourglassSplit}
                  title="Pending verification"
                  value={stats.pending}
                  subtitle="Waiting for review"
                />
              </div>
              <div className="col-md-6 col-xl-3">
                <StatCard
                  icon={CheckCircleFill}
                  title="Successful payments"
                  value={stats.approved}
                  subtitle="Card success + admin-approved"
                />
              </div>
              <div className="col-md-6 col-xl-3">
                <StatCard
                  icon={XCircleFill}
                  title="Rejected payments"
                  value={stats.rejected}
                  subtitle="Need resubmission"
                />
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
                  placeholder="Search by student name or receipt number..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ ...fieldStyle, fontSize: "13.5px" }}
                />
              </div>

              <div className="d-flex flex-wrap gap-2">
                <button
                  className="btn rounded-pill px-3 py-2 d-flex align-items-center gap-2 fw-bold"
                  onClick={() => setShowFilters(!showFilters)}
                  style={{ ...ghostBtn, fontSize: "13.5px" }}
                >
                  <Filter size={15} />
                  Filters
                  <ChevronDown size={13} className={showFilters ? "rotate-180" : ""} />
                </button>
                <button
                  className="btn rounded-pill px-3 py-2 d-flex align-items-center gap-2 fw-bold"
                  onClick={loadPayments}
                  style={{ ...ghostBtn, fontSize: "13.5px" }}
                >
                  <ArrowClockwise size={15} className={loading ? "spin" : ""} />
                  Refresh
                </button>
                {/* Export lived here only to produce payment documents. That
                    now belongs to the Payment Reports page, reached from the
                    "Get Monthly/Yearly Report" button below. */}
              </div>
            </div>

            {/* ================= FILTERS ================= */}
            {showFilters && (
              <div
                className="row g-3 mb-4 p-3 rounded-4"
                style={{ background: t.surface, border: `1px solid ${t.border}`, animation: "slideDown 0.3s ease" }}
              >
                <div className="col-md-3">
                  <label className="fw-bold small mb-2 d-block" style={{ color: t.text }}>
                    Grade
                  </label>
                  <select
                    className="form-select rounded-pill"
                    value={selectedGrade}
                    onChange={(e) => setSelectedGrade(e.target.value)}
                    style={fieldStyle}
                  >
                    <option>All Grades</option>
                    {[6, 7, 8, 9, 10, 11, 12].map((g) => (
                      <option key={g}>Grade {g}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="fw-bold small mb-2 d-block" style={{ color: t.text }}>
                    Payment method
                  </label>
                  <select
                    className="form-select rounded-pill"
                    value={selectedMethod}
                    onChange={(e) => setSelectedMethod(e.target.value)}
                    style={fieldStyle}
                  >
                    <option>All Methods</option>
                    <option>Bank Deposit</option>
                    <option>Credit Card</option>
                    <option>Debit Card</option>
                    <option>Online Payment</option>
                  </select>
                </div>
                <div className="col-md-3">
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
                    <option>Pending</option>
                    <option>Success</option>
                    <option>Approved</option>
                    <option>Rejected</option>
                  </select>
                </div>
                <div className="col-md-3 d-flex align-items-end">
                  <button
                    className="btn w-100 rounded-pill fw-bold"
                    style={ghostBtn}
                    onClick={() => {
                      setSelectedGrade("All Grades");
                      setSelectedMethod("All Methods");
                      setSelectedStatus("All Status");
                      setSearch("");
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              </div>
            )}

            {/* The Payments page is the starting point only — monthly and
                yearly report generation lives on its own page. */}
            <div className="d-flex justify-content-end mb-3">
              <button
                className="btn rounded-pill fw-bold px-4 d-flex align-items-center gap-2 border-0"
                style={{ ...navyBtn, fontSize: 13 }}
                onClick={() => navigate("/admin-payment-reports")}
              >
                <FileEarmarkText size={14} />
                Get Monthly/Yearly Report
              </button>
            </div>

            {/* ================= PAYMENT TABLE ================= */}
            <div className="rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}`, overflow: "hidden" }}>
              {loading ? (
                <div className="text-center py-5">
                  <div
                    className="spinner-border"
                    role="status"
                    style={{ color: COLORS.navy, width: "2rem", height: "2rem" }}
                  >
                    <span className="visually-hidden">Loading...</span>
                  </div>
                  <p className="mt-2" style={{ color: t.textMuted }}>
                    Loading payments...
                  </p>
                </div>
              ) : (
                <>
                  <div className="table-responsive">
                    <table className="table align-middle mb-0">
                      <thead>
                        <tr style={{ background: t.surfaceSoft }}>
                          {[
                            { key: "receiptNumber", label: "Receipt no" },
                            { key: "firstName", label: "Student" },
                            { key: "teacher", label: "Teacher" },
                            { key: "grade", label: "Grade" },
                            { key: "subject", label: "Subject" },
                            { key: "paymentYear", label: "Month/Year" },
                            { key: "amount", label: "Amount" },
                            { key: "paymentMethod", label: "Method" },
                            { key: "status", label: "Status" },
                          ].map(({ key, label }) => (
                            <th
                              key={key}
                              className="py-3 fw-bold border-0"
                              style={{
                                fontSize: "11.5px",
                                letterSpacing: "0.4px",
                                cursor: "pointer",
                                userSelect: "none",
                                color: t.textMuted,
                              }}
                              onClick={() => handleSort(key)}
                            >
                              <div className="d-flex align-items-center gap-1">
                                {label}
                                {sortField === key &&
                                  (sortDirection === "asc" ? (
                                    <ChevronUp size={13} color={COLORS.navy} />
                                  ) : (
                                    <ChevronDown size={13} color={COLORS.navy} />
                                  ))}
                              </div>
                            </th>
                          ))}
                          <th
                            className="text-center py-3 border-0"
                            style={{ fontSize: "11.5px", letterSpacing: "0.4px", color: t.textMuted }}
                          >
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {currentItems.length === 0 ? (
                          <tr>
                            <td colSpan="10" className="text-center py-5 border-0">
                              <div className="d-flex flex-column align-items-center">
                                <Search size={40} color={t.textFaint} className="mb-3" />
                                <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                                  No payments found
                                </h6>
                                <small style={{ color: t.textMuted }}>Try adjusting your search or filters.</small>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          currentItems.map((payment) => {
                            const tone = statusTone(payment.status);
                            return (
                              <tr
                                key={payment._id}
                                className="table-row-hover"
                                style={{ borderTop: `1px solid ${t.border}` }}
                              >
                                <td className="ps-4 border-0">
                                  <span className="fw-bold" style={{ fontSize: "12.5px", color: t.text }}>
                                    {payment.receiptNumber}
                                  </span>
                                </td>
                                <td className="border-0">
                                  <div className="fw-bold" style={{ fontSize: "13.5px", color: t.text }}>
                                    {payment.firstName} {payment.lastName}
                                  </div>
                                </td>
                                <td className="border-0" style={{ fontSize: "13px", color: t.textMuted }}>
                                  {payment.teacher}
                                </td>
                                <td className="border-0">
                                  <span
                                    className="rounded-pill px-3 py-1 fw-bold"
                                    style={{
                                      background: darkMode ? "rgba(255,255,255,0.10)" : "rgba(0,24,69,0.08)",
                                      color: darkMode ? COLORS.white : COLORS.navy,
                                      fontSize: "11px",
                                    }}
                                  >
                                    {payment.grade}
                                  </span>
                                </td>
                                <td className="border-0" style={{ fontSize: "13px", color: t.textMuted }}>
                                  {payment.subject}
                                </td>
                                <td className="border-0" style={{ fontSize: "13px", color: t.textMuted }}>
                                  {payment.paymentMonth} {payment.paymentYear}
                                </td>
                                <td className="border-0">
                                  <span className="fw-bold" style={{ fontSize: "13.5px", color: t.text }}>
                                    Rs. {payment.amount.toLocaleString()}
                                  </span>
                                </td>
                                <td className="border-0">
                                  <span
                                    className="rounded-pill px-3 py-1 fw-bold"
                                    style={{ background: t.surfaceSoft, color: t.textMuted, fontSize: "10.5px" }}
                                  >
                                    {payment.paymentMethod}
                                  </span>
                                </td>
                                <td className="border-0">
                                  <span
                                    className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1"
                                    style={{ background: `${tone.color}1f`, color: tone.color, fontSize: "10.5px" }}
                                  >
                                    <tone.icon size={10} />
                                    {payment.status}
                                  </span>
                                </td>
                                <td className="border-0">
                                  <div className="d-flex justify-content-center gap-2">
                                    <button
                                      className="d-flex align-items-center justify-content-center rounded-circle border-0 action-icon-btn"
                                      style={{ width: "32px", height: "32px", background: "#0ea5e91f", color: "#0ea5e9" }}
                                      onClick={() => viewPayment(payment._id)}
                                      title="View details"
                                    >
                                      <EyeFill size={13} />
                                    </button>
                                    {payment.status === "Pending" && (
                                      <>
                                        <button
                                          className="d-flex align-items-center justify-content-center rounded-circle border-0 action-icon-btn"
                                          style={{ width: "32px", height: "32px", background: "#10b9811f", color: "#10b981" }}
                                          onClick={() => approvePayment(payment._id)}
                                          title="Approve"
                                        >
                                          <CheckCircleFill size={13} />
                                        </button>
                                        <button
                                          className="d-flex align-items-center justify-content-center rounded-circle border-0 action-icon-btn"
                                          style={{ width: "32px", height: "32px", background: "#ef44441f", color: "#ef4444" }}
                                          onClick={() => rejectPayment(payment._id)}
                                          title="Reject"
                                        >
                                          <XCircleFill size={13} />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* ================= TABLE FOOTER ================= */}
                  <div className="py-3 px-4" style={{ borderTop: `1px solid ${t.border}` }}>
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
                      <div className="d-flex align-items-center gap-3">
                        <small style={{ color: t.textMuted }}>
                          Showing {startIndex + 1}–{Math.min(endIndex, totalItems)} of {totalItems} transactions
                        </small>
                        <select
                          className="form-select form-select-sm rounded-pill"
                          style={{ width: "80px", ...fieldStyle }}
                          value={itemsPerPage}
                          onChange={(e) => setItemsPerPage(Number(e.target.value))}
                        >
                          <option value={5}>5</option>
                          <option value={10}>10</option>
                          <option value={25}>25</option>
                          <option value={50}>50</option>
                        </select>
                      </div>
                      <div className="d-flex gap-1">
                        <button
                          className="btn btn-sm rounded-pill px-3 fw-bold"
                          style={{ ...ghostBtn, fontSize: "12.5px" }}
                          onClick={() => setCurrentPage(1)}
                          disabled={currentPage === 1}
                        >
                          First
                        </button>
                        <button
                          className="btn btn-sm rounded-pill px-3 fw-bold"
                          style={{ ...ghostBtn, fontSize: "12.5px" }}
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                          disabled={currentPage === 1}
                        >
                          Previous
                        </button>
                        {[...Array(Math.min(5, totalPages))].map((_, i) => {
                          let pageNum;
                          if (totalPages <= 5) {
                            pageNum = i + 1;
                          } else if (currentPage <= 3) {
                            pageNum = i + 1;
                          } else if (currentPage >= totalPages - 2) {
                            pageNum = totalPages - 4 + i;
                          } else {
                            pageNum = currentPage - 2 + i;
                          }
                          const active = currentPage === pageNum;
                          return (
                            <button
                              key={pageNum}
                              className="btn btn-sm rounded-pill px-3 fw-bold border-0"
                              style={{ ...(active ? navyBtn : ghostBtn), fontSize: "12.5px" }}
                              onClick={() => setCurrentPage(pageNum)}
                            >
                              {pageNum}
                            </button>
                          );
                        })}
                        <button
                          className="btn btn-sm rounded-pill px-3 fw-bold"
                          style={{ ...ghostBtn, fontSize: "12.5px" }}
                          onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                          disabled={currentPage === totalPages}
                        >
                          Next
                        </button>
                        <button
                          className="btn btn-sm rounded-pill px-3 fw-bold"
                          style={{ ...ghostBtn, fontSize: "12.5px" }}
                          onClick={() => setCurrentPage(totalPages)}
                          disabled={currentPage === totalPages}
                        >
                          Last
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

          </div>
        </div>
      </div>

      {/* ================= PAYMENT DETAILS MODAL ================= */}
      {(viewingPayment || loadingDetails) && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setViewingPayment(null);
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
            {loadingDetails ? (
              <div className="text-center py-5">
                <div
                  className="spinner-border"
                  role="status"
                  style={{ color: COLORS.navy, width: "2rem", height: "2rem" }}
                >
                  <span className="visually-hidden">Loading...</span>
                </div>
              </div>
            ) : (
              <>
                <div
                  className="d-flex justify-content-between align-items-center px-4 py-3"
                  style={{ borderBottom: `1px solid ${t.border}` }}
                >
                  <h6 className="fw-bold mb-0" style={{ color: t.text }}>
                    Payment details
                  </h6>
                  <button
                    onClick={() => setViewingPayment(null)}
                    className="d-flex align-items-center justify-content-center border-0"
                    style={{ width: "30px", height: "30px", borderRadius: "50%", background: t.surfaceSoft, color: t.text }}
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
                      <ReceiptCutoff size={22} color={COLORS.navy} />
                    </div>
                    <div className="fw-bold" style={{ fontSize: "26px", color: t.text }}>
                      Rs. {viewingPayment.amount?.toLocaleString()}
                    </div>
                    {(() => {
                      const tone = statusTone(viewingPayment.status);
                      return (
                        <span
                          className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1 mt-2"
                          style={{ background: `${tone.color}1f`, color: tone.color, fontSize: "11px" }}
                        >
                          <tone.icon size={10} />
                          {viewingPayment.status}
                        </span>
                      );
                    })()}
                  </div>

                  <div className="mb-4">
                    {[
                      { label: "Receipt no", value: viewingPayment.receiptNumber },
                      { label: "Student", value: `${viewingPayment.firstName} ${viewingPayment.lastName}` },
                      { label: "Teacher", value: viewingPayment.teacher },
                      { label: "Grade", value: viewingPayment.grade },
                      { label: "Subject", value: viewingPayment.subject },
                      { label: "Month/Year", value: `${viewingPayment.paymentMonth} ${viewingPayment.paymentYear}` },
                      { label: "Payment method", value: viewingPayment.paymentMethod },
                      { label: "Date", value: new Date(viewingPayment.createdAt).toLocaleDateString() },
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

                  {viewingPayment.paymentMethod === "Bank Deposit" && (
                    <div className="mb-4">
                      <div className="fw-bold mb-2" style={{ fontSize: "12.5px", color: t.textMuted }}>
                        Uploaded bank slip
                      </div>
                      {/* Shared viewer — image, PDF and missing-file cases all
                          behave the same here as on the Payment Details page
                          and the Teacher payment modal. */}
                      <BankSlipThumbnail
                        slipImage={viewingPayment.slipImage}
                        fallbackSrc={slip}
                        missing={slipMissing}
                        onMissing={() => setSlipMissing(true)}
                        onOpen={() => setZoomedSlip(true)}
                        border={`1px solid ${t.border}`}
                        muted={t.textMuted}
                      />
                    </div>
                  )}

                  <div className="d-flex gap-2">
                    {viewingPayment.status === "Pending" && (
                      <>
                        <button
                          className="btn rounded-pill fw-bold border-0 flex-grow-1 d-flex align-items-center justify-content-center gap-2"
                          style={{ background: "#10b981", color: COLORS.white, fontSize: "13px", padding: "10px" }}
                          onClick={async () => {
                            const ok = await approvePayment(viewingPayment._id);
                            if (ok) setViewingPayment(null);
                          }}
                        >
                          <CheckCircleFill size={14} />
                          Approve
                        </button>
                        <button
                          className="btn rounded-pill fw-bold border-0 flex-grow-1 d-flex align-items-center justify-content-center gap-2"
                          style={{ background: "#ef4444", color: COLORS.white, fontSize: "13px", padding: "10px" }}
                          onClick={async () => {
                            const ok = await rejectPayment(viewingPayment._id);
                            if (ok) setViewingPayment(null);
                          }}
                        >
                          <XCircleFill size={14} />
                          Reject
                        </button>
                      </>
                    )}
                    {viewingPayment.status !== "Pending" && (
                      <button
                        className="btn rounded-pill fw-bold flex-grow-1"
                        style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}`, fontSize: "13px", padding: "10px" }}
                        onClick={() => setViewingPayment(null)}
                      >
                        Close
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= BANK DEPOSIT SLIP POPUP =================
          Shared component, so this popup is identical on the Payment
          Details page and the Teacher payment modal. Rendered above the
          details panel (z-index 2000 vs its 1050), so Approve/Reject
          underneath are untouched and closing returns to the same panel. */}
      <BankSlipModal
        slipImage={viewingPayment?.slipImage}
        fallbackSrc={slip}
        open={!!zoomedSlip && !!viewingPayment}
        onClose={() => setZoomedSlip(null)}
        darkMode={darkMode}
      />

      {/* ================= GLOBAL STYLES ================= */}
      <style>{`
        .table-row-hover {
          transition: background 0.2s ease;
        }
        .table-row-hover:hover {
          background: ${t.surfaceSoft} !important;
        }

        .action-icon-btn {
          transition: transform 0.15s ease, filter 0.15s ease;
        }
        .action-icon-btn:hover {
          transform: translateY(-2px);
          filter: brightness(0.95);
        }

        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes slideDown {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .spin {
          animation: spin 1s linear infinite;
        }

        .rotate-180 {
          transform: rotate(180deg);
          transition: transform 0.3s ease;
        }
      `}</style>
    </div>
  );
}

export default AdminPayments;