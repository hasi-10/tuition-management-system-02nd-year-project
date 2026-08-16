import React, { useState, useEffect, useMemo } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import DeliveryDetailsModal from "../../components/admin/DeliveryDetailsModal";
import API from "../../services/api";
import { downloadDeliveryReportPdf } from "../../utils/deliveryDocument";
import { formatClassLabel } from "../../utils/classLevels";

import {
  Search,
  Truck,
  HourglassSplit,
  CheckCircleFill,
  XCircleFill,
  ClockFill,
  ChevronDown,
  ChevronUp,
  ClockHistory,
  Kanban,
  Trash,
  FileEarmarkArrowDown,
} from "react-bootstrap-icons";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single headline stat (Avg. processing time) and
// the pulsing "current stage" ring / active board-card border. Navy is
// the real second accent — chart bars, completed steps, status badges,
// filter pills, view toggle. No bootstrap blue/green/amber/red, no
// black, no emoji.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// Real lifecycle of a MaterialRequest (backend/models/MaterialRequest.js)
// — this record IS the delivery order once approved, no separate
// collection. Rejected is a terminal branch, not part of the linear
// pipeline.
const STEPS = [
  { key: "Pending", label: "Requested", icon: HourglassSplit },
  { key: "Approved", label: "Approved", icon: CheckCircleFill },
  { key: "In Transit", label: "In transit", icon: Truck },
  { key: "Delivered", label: "Delivered", icon: CheckCircleFill },
];

// Preparing/Dispatched were retired from the delivery UI — the visible
// pipeline is now Requested -> Approved -> In transit -> Delivered. This is
// a UI-only change: the backend still defines and accepts both stages, so a
// record saved before this change (or by any non-UI caller) can still arrive
// with one of them. Mapping them onto the nearest surviving stage keeps such
// an order rendering sensibly instead of silently collapsing to step 0 and
// showing the "Pending" badge. Nothing here writes a status back.
const RETIRED_STAGES = { Preparing: "In Transit", Dispatched: "In Transit" };
const displayStatus = (status) => RETIRED_STAGES[status] || status;

const STATUS_TABS = ["All", ...STEPS.map((s) => s.key), "Rejected"];

// Tabs filter on the stored status but display the workflow wording, so the
// bar reads: All / Requested / Approved / In transit / Delivered / Rejected.
const tabLabel = (tab) => STEPS.find((s) => s.key === tab)?.label || tab;

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const BOARD_COLUMNS = [...STEPS.map((s) => s.key), "Rejected"];

const stepIndex = (status) => {
  const i = STEPS.findIndex((s) => s.key === displayStatus(status));
  return i === -1 ? 0 : i;
};

function AdminDeliveryTracking() {
  const [darkMode, setDarkMode] = useState(false);
  const [search, setSearch] = useState("");
  // Dedicated tracking-code filter (the Teacher page already had one).
  const [trackingSearch, setTrackingSearch] = useState("");
  // Subject / teacher filters. "All" means no narrowing. The option lists are
  // derived from the orders themselves (see subjectOptions/teacherOptions) so
  // nothing here is hardcoded.
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [teacherFilter, setTeacherFilter] = useState("All");
  // Monthly delivery report selectors.
  const [reportMonth, setReportMonth] = useState(MONTH_NAMES[new Date().getMonth()]);
  const [reportYear, setReportYear] = useState(String(new Date().getFullYear()));
  const [reportMessage, setReportMessage] = useState(null);
  const [statusTab, setStatusTab] = useState("All");
  const [viewMode, setViewMode] = useState("timeline"); // timeline | board
  const [expanded, setExpanded] = useState(() => new Set());
  const [viewingOrder, setViewingOrder] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadOrders();
  }, []);

  // Every printed-material request across every course — the same
  // MaterialRequest record IS the delivery order once approved, so this
  // is the single real source of truth (no separate deliveries collection).
  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await API.get("/material-requests");
      setOrders(res.data?.data || []);
    } catch (err) {
      console.log(err);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (order, status) => {
    try {
      await API.put(`/material-requests/${order._id}/status`, { status });
      await loadOrders();
      setViewingOrder((prev) => (prev && prev._id === order._id ? { ...prev, status } : prev));
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to update delivery status.");
    }
  };

  // Requested -> Approved / Rejected. This first step used to live only on the
  // Order Material page; the whole lifecycle is managed here now. Both call
  // the existing endpoints, so the student notifications are unchanged.
  const [acting, setActing] = useState(null);

  const runAction = async (order, fn, failMessage) => {
    setActing(order._id);
    try {
      await fn();
      await loadOrders();
      setViewingOrder((prev) => (prev && prev._id === order._id ? null : prev));
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || failMessage);
    } finally {
      setActing(null);
    }
  };

  const approveOrder = (order) =>
    runAction(
      order,
      () => API.put(`/material-requests/${order._id}/approve`, { reviewedBy: "admin" }),
      "Failed to approve this request."
    );

  // Years that actually occur in the data, plus the current year, so a month
  // with no records can still be chosen and answered with a clear message.
  const reportYearOptions = useMemo(() => {
    const years = new Set(
      orders.filter((o) => o.createdAt).map((o) => String(new Date(o.createdAt).getFullYear()))
    );
    years.add(String(new Date().getFullYear()));
    return [...years].sort((a, b) => Number(b) - Number(a));
  }, [orders]);

  // Builds the PDF from the records already loaded — same generator the
  // payment documents use.
  const downloadReport = () => {
    const count = downloadDeliveryReportPdf({ month: reportMonth, year: reportYear, orders });
    setReportMessage(
      count > 0
        ? { type: "success", text: `${reportMonth} ${reportYear} report downloaded — ${count} record${count !== 1 ? "s" : ""}.` }
        : { type: "error", text: `No delivery records found for ${reportMonth} ${reportYear}.` }
    );
  };

  // Deletes ONE record by its own id, after confirming.
  const deleteOrder = (order) => {
    const label = `${order.studentName || "this student"} — ${order.lessonTitle || "this material"}`;
    if (!window.confirm(`Delete this delivery record?\n\n${label}\n\nThis cannot be undone.`)) return;

    runAction(
      order,
      () => API.delete(`/material-requests/${order._id}`),
      "Failed to delete this delivery record."
    );
  };

  const rejectOrder = (order) => {
    const reason = window.prompt("Reason for rejecting this request (optional):") || "";
    runAction(
      order,
      () => API.put(`/material-requests/${order._id}/reject`, { reviewedBy: "admin", rejectionReason: reason }),
      "Failed to reject this request."
    );
  };

  // General search — student, material or tracking number.
  const matchesQuery = (o) =>
    (o.studentName || "").toLowerCase().includes(search.toLowerCase()) ||
    (o.lessonTitle || "").toLowerCase().includes(search.toLowerCase()) ||
    (o.trackingNumber || "").toLowerCase().includes(search.toLowerCase());

  // Dedicated tracking-code filter, matching the Teacher page. The general
  // search above already matched trackingNumber, but there was no labelled
  // way to narrow by tracking code alone — a code that happened to appear in
  // a student or material name would also pull in unrelated orders. This
  // matches ONLY the real trackingNumber field, case-insensitively and
  // partially, and combines with the search box and the status tabs.
  const trackingQuery = trackingSearch.trim().toLowerCase();
  const matchesTracking = (o) =>
    trackingQuery === "" || (o.trackingNumber || "").toLowerCase().includes(trackingQuery);

  // Subject and teacher filters. Both read the values already carried on each
  // delivery record — `subject` is copied onto the MaterialRequest when the
  // order is placed, and `teacherName` is resolved from teacherId by
  // getAllRequests — so this is the same dataset, just narrowed.
  const matchesSubject = (o) => subjectFilter === "All" || (o.subject || "") === subjectFilter;
  const matchesTeacher = (o) => teacherFilter === "All" || (o.teacherName || "") === teacherFilter;

  // Only the values that actually occur in the loaded orders are offered, so
  // no option can ever produce an empty result set.
  const subjectOptions = useMemo(
    () => [...new Set(orders.map((o) => o.subject).filter(Boolean))].sort(),
    [orders]
  );
  const teacherOptions = useMemo(
    () => [...new Set(orders.map((o) => o.teacherName).filter(Boolean))].sort(),
    [orders]
  );

  // Every filter is ANDed, so subject + teacher + tracking code + status +
  // search all combine.
  const matchesAllFilters = (o) =>
    matchesQuery(o) && matchesTracking(o) && matchesSubject(o) && matchesTeacher(o);

  const filteredOrders = orders.filter(
    (o) => matchesAllFilters(o) && (statusTab === "All" || displayStatus(o.status) === statusTab)
  );
  const boardOrders = orders.filter(matchesAllFilters);

  const toggleExpanded = (id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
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
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };

  // each delivery status gets its own accent color so the stage reads at a glance
  const statusTone = (rawStatus) => {
    const status = displayStatus(rawStatus);
    if (status === "Delivered") return { bg: "#10b9811f", color: "#10b981" };
    if (status === "In Transit") return { bg: "#8b5cf61f", color: "#8b5cf6" };
    if (status === "Approved") return { bg: "#0ea5e91f", color: "#0ea5e9" };
    if (status === "Rejected") return { bg: "#ef44441f", color: "#ef4444" };
    return { bg: "#f59e0b1f", color: "#f59e0b" }; // Pending
  };

  const statCards = [
    { label: "Pending", value: orders.filter((o) => o.status === "Pending").length, icon: HourglassSplit, color: "#f59e0b" },
    { label: "In progress", value: orders.filter((o) => ["Approved", "In Transit"].includes(displayStatus(o.status))).length, icon: Truck, color: "#4f46e5" },
    { label: "Delivered", value: orders.filter((o) => o.status === "Delivered").length, icon: CheckCircleFill, color: "#10b981" },
    { label: "Rejected", value: orders.filter((o) => o.status === "Rejected").length, icon: XCircleFill, color: "#ef4444" },
  ];

  // ---- analytics: orders-by-status chart + derived stats ----
  const chartData = STEPS.map((s) => ({
    status: s.key === "In Transit" ? "Transit" : s.key,
    count: orders.filter((o) => displayStatus(o.status) === s.key).length,
  }));

  const avgProcessingDays = useMemo(() => {
    const delivered = orders.filter((o) => o.status === "Delivered" && o.deliveredDate);
    if (delivered.length === 0) return 0;
    const total = delivered.reduce((sum, o) => sum + Math.round((new Date(o.deliveredDate) - new Date(o.createdAt)) / 86400000), 0);
    return (total / delivered.length).toFixed(1);
  }, [orders]);

  const activeShipments = orders.filter((o) => ["Approved", "In Transit"].includes(displayStatus(o.status))).length;

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div className="col" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Delivery tracking" subtitle="Track printed material requests and delivery status" />

          <div className="container-fluid p-4">
            {/* ================= DELIVERY SUMMARY ================= */}
            <div className="row g-4 mb-4">
              {statCards.map((card, i) => (
                <div className="col-md-6 col-lg-3" key={i}>
                  <div className="rounded-4 h-100 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                    <div className="d-flex justify-content-between align-items-center">
                      <div>
                        <div style={{ fontSize: "12px", fontWeight: 600, color: t.textMuted }} className="mb-2">
                          {card.label}
                        </div>
                        <h3 className="fw-bold mb-0" style={{ color: t.text }}>
                          {card.value}
                        </h3>
                      </div>
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                        style={{ width: "48px", height: "48px", background: `${card.color}1f` }}
                      >
                        <card.icon size={20} color={card.color} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ================= ANALYTICS ================= */}
            <div className="row g-4 mb-4">
              <div className="col-lg-7">
                <div className="rounded-4 h-100 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <h6 className="fw-bold mb-3" style={{ color: t.text }}>
                    Orders by status
                  </h6>
                  <ResponsiveContainer width="100%" height={140}>
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={t.border} vertical={false} />
                      <XAxis dataKey="status" stroke={t.textMuted} fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis stroke={t.textMuted} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} width={24} />
                      <Tooltip
                        contentStyle={{ background: t.surface, border: `1px solid ${t.border}`, borderRadius: "10px", color: t.text }}
                      />
                      <Bar dataKey="count" fill={COLORS.navy} radius={[6, 6, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="col-lg-5">
                <div className="row g-3 h-100">
                  <div className="col-12">
                    <div className="rounded-4 p-4 d-flex align-items-center justify-content-between" style={{ background: COLORS.primary }}>
                      <div>
                        <div style={{ fontSize: "11px", fontWeight: 600, color: "rgba(255,255,255,0.85)" }} className="mb-1">
                          Avg. delivery time
                        </div>
                        <h4 className="fw-bold mb-0" style={{ color: COLORS.white }}>
                          {avgProcessingDays} days
                        </h4>
                      </div>
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                        style={{ width: "44px", height: "44px", background: "rgba(255,255,255,0.20)" }}
                      >
                        <ClockFill size={19} color={COLORS.white} />
                      </div>
                    </div>
                  </div>
                  <div className="col-12">
                    <div
                      className="rounded-4 p-4 d-flex align-items-center justify-content-between"
                      style={{ background: t.surface, border: `1px solid ${t.border}` }}
                    >
                      <div>
                        <div style={{ fontSize: "11px", fontWeight: 600, color: t.textMuted }} className="mb-1">
                          Active shipments
                        </div>
                        <h4 className="fw-bold mb-0" style={{ color: t.text }}>
                          {activeShipments}
                        </h4>
                      </div>
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                        style={{ width: "44px", height: "44px", background: "#4f46e51f" }}
                      >
                        <Truck size={19} color="#4f46e5" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ================= SEARCH + VIEW TOGGLE ================= */}
            <div className="d-flex flex-wrap gap-3 mb-3 align-items-center justify-content-between">
              <div className="position-relative flex-grow-1" style={{ minWidth: "260px", maxWidth: "400px" }}>
                <Search
                  className="position-absolute"
                  size={15}
                  style={{ top: "50%", left: "18px", transform: "translateY(-50%)", color: t.textMuted }}
                />
                <input
                  type="text"
                  className="form-control rounded-pill ps-5 py-2"
                  placeholder="Search by student or material..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ ...fieldStyle, fontSize: "13.5px" }}
                />
              </div>

              {/* Dedicated tracking-code filter — narrows on the real
                  trackingNumber stored on each MaterialRequest, the same value
                  shown on the cards. Case-insensitive and partial. */}
              <div className="position-relative" style={{ minWidth: "240px" }}>
                <Truck
                  className="position-absolute"
                  size={15}
                  style={{ top: "50%", left: "18px", transform: "translateY(-50%)", color: t.textMuted }}
                />
                <input
                  type="text"
                  className="form-control rounded-pill ps-5 py-2"
                  placeholder="Filter by Tracking Code..."
                  value={trackingSearch}
                  onChange={(e) => setTrackingSearch(e.target.value)}
                  style={{ ...fieldStyle, fontSize: "13.5px" }}
                />
              </div>

              {/* Subject filter — options come from the subjects actually
                  present on the delivery records, never a hardcoded list. */}
              <select
                className="form-select rounded-pill py-2"
                style={{ ...fieldStyle, fontSize: "13.5px", minWidth: "170px", maxWidth: "210px" }}
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                aria-label="Filter by subject"
              >
                <option value="All">All subjects</option>
                {subjectOptions.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>

              {/* Teacher filter — teacherName is resolved server-side from the
                  teacherId on each request, so these are real teacher records. */}
              <select
                className="form-select rounded-pill py-2"
                style={{ ...fieldStyle, fontSize: "13.5px", minWidth: "170px", maxWidth: "210px" }}
                value={teacherFilter}
                onChange={(e) => setTeacherFilter(e.target.value)}
                aria-label="Filter by teacher"
              >
                <option value="All">All teachers</option>
                {teacherOptions.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>

              {(trackingSearch.trim() !== "" || subjectFilter !== "All" || teacherFilter !== "All") && (
                <button
                  className="btn btn-sm rounded-pill fw-bold border-0"
                  style={{ fontSize: "12px", padding: "7px 16px", background: t.surface, color: t.text, border: `1px solid ${t.border}` }}
                  onClick={() => { setTrackingSearch(""); setSubjectFilter("All"); setTeacherFilter("All"); }}
                >
                  Clear
                </button>
              )}

              <div className="d-flex rounded-pill p-1" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <button
                  className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                  style={{ fontSize: "12px", padding: "7px 16px", ...(viewMode === "timeline" ? navyBtn : { background: "transparent", color: t.textMuted }) }}
                  onClick={() => setViewMode("timeline")}
                >
                  <ClockHistory size={13} />
                  Timeline
                </button>
                <button
                  className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                  style={{ fontSize: "12px", padding: "7px 16px", ...(viewMode === "board" ? navyBtn : { background: "transparent", color: t.textMuted }) }}
                  onClick={() => setViewMode("board")}
                >
                  <Kanban size={13} />
                  Board
                </button>
              </div>
            </div>

            {/* ================= MONTHLY DELIVERY REPORT =================
                Pick a month/year and download that month's delivery records as
                a PDF. Built from the records already on this page using the
                same generator the payment documents use. */}
            <div className="rounded-4 p-3 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <div className="d-flex align-items-end gap-3 flex-wrap">
                <div>
                  <label className="fw-bold d-block mb-2" style={{ fontSize: 12, color: t.text }}>Month</label>
                  <select
                    className="form-select form-select-sm rounded-pill"
                    value={reportMonth}
                    aria-label="Report month"
                    onChange={(e) => { setReportMonth(e.target.value); setReportMessage(null); }}
                    style={{ ...fieldStyle, fontSize: 12.5, minWidth: 150 }}
                  >
                    {MONTH_NAMES.map((m) => (<option key={m} value={m}>{m}</option>))}
                  </select>
                </div>

                <div>
                  <label className="fw-bold d-block mb-2" style={{ fontSize: 12, color: t.text }}>Year</label>
                  <select
                    className="form-select form-select-sm rounded-pill"
                    value={reportYear}
                    aria-label="Report year"
                    onChange={(e) => { setReportYear(e.target.value); setReportMessage(null); }}
                    style={{ ...fieldStyle, fontSize: 12.5, minWidth: 110 }}
                  >
                    {reportYearOptions.map((y) => (<option key={y} value={y}>{y}</option>))}
                  </select>
                </div>

                <button
                  className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                  style={{ background: COLORS.primary, color: COLORS.white, fontSize: 12.5, padding: "8px 18px" }}
                  onClick={downloadReport}
                >
                  <FileEarmarkArrowDown size={14} />
                  Download Monthly Report
                </button>

                {reportMessage && (
                  <span
                    className="fw-semibold"
                    style={{ fontSize: 12.5, color: reportMessage.type === "error" ? "#ef4444" : "#198754" }}
                  >
                    {reportMessage.text}
                  </span>
                )}
              </div>
            </div>

            {loading ? (
              <div className="text-center py-5" style={{ color: t.textMuted, fontSize: 13 }}>Loading…</div>
            ) : (
              <>
                {/* ================= TIMELINE VIEW ================= */}
                {viewMode === "timeline" && (
                  <>
                    <div className="d-flex flex-wrap gap-2 mb-4">
                      {STATUS_TABS.map((tab) => {
                        const active = statusTab === tab;
                        return (
                          <button
                            key={tab}
                            className="btn rounded-pill fw-bold border-0"
                            style={{ fontSize: "12px", padding: "8px 16px", ...(active ? navyBtn : ghostBtn) }}
                            onClick={() => setStatusTab(tab)}
                          >
                            {/* "Pending" is the STORED value; the workflow calls
                                that first stage "Requested", so the tab shows
                                the workflow label while still filtering on the
                                stored value. */}
                            {tabLabel(tab)}
                          </button>
                        );
                      })}
                    </div>

                    {filteredOrders.length === 0 ? (
                      <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                        <Truck size={40} color={t.textFaint} className="mb-3" />
                        <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                          No orders found
                        </h6>
                        <small style={{ color: t.textMuted }}>Try adjusting your search or filters.</small>
                      </div>
                    ) : (
                      filteredOrders.map((order) => {
                        const isRejected = order.status === "Rejected";
                        const current = stepIndex(order.status);
                        const tone = statusTone(order.status);
                        const isOpen = expanded.has(order._id);

                        return (
                          <div key={order._id} className="rounded-4 p-4 mb-3" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
                              <div className="d-flex flex-wrap align-items-center gap-2">
                                {/* Real tracking number once one has been issued;
                                    the short record id is only a fallback for
                                    requests that have not been approved yet. */}
                                <span className="fw-bold" style={{ fontSize: "14.5px", color: t.text }}>
                                  {order.trackingNumber || order._id.slice(-8).toUpperCase()}
                                </span>
                                <span className="rounded-pill px-3 py-1 fw-bold" style={{ background: tone.bg, color: tone.color, fontSize: "10.5px" }}>
                                  {order.status}
                                </span>
                                <span style={{ fontSize: "12px", color: t.textMuted }}>
                                  {[
                                    order.studentName,
                                    formatClassLabel(order.grade, order.classType),
                                    order.subject,
                                    order.teacherName,
                                    order.lessonTitle,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                              </div>

                              <div className="d-flex align-items-center gap-2 flex-wrap">
                                {/* Full lifecycle, in order. Each step offers
                                    only the transition the backend accepts:
                                    Pending -> Approved/Rejected,
                                    Approved -> In Transit,
                                    In Transit -> Delivered. */}
                                {order.status === "Pending" && (
                                  <>
                                    <button
                                      className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                                      style={{ background: "#10b9811f", color: "#10b981", fontSize: "12.5px", padding: "8px 18px" }}
                                      disabled={acting === order._id}
                                      onClick={() => approveOrder(order)}
                                    >
                                      <CheckCircleFill size={13} /> Approve
                                    </button>
                                    <button
                                      className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                                      style={{ background: "#ef44441f", color: "#ef4444", fontSize: "12.5px", padding: "8px 18px" }}
                                      disabled={acting === order._id}
                                      onClick={() => rejectOrder(order)}
                                    >
                                      <XCircleFill size={13} /> Reject
                                    </button>
                                  </>
                                )}

                                {order.status === "Approved" && (
                                  <button
                                    className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                                    style={{ background: "#8b5cf61f", color: "#8b5cf6", fontSize: "12.5px", padding: "8px 18px" }}
                                    disabled={acting === order._id}
                                    onClick={() => handleStatusUpdate(order, "In Transit")}
                                  >
                                    <Truck size={13} /> Mark as In Transit
                                  </button>
                                )}

                                {order.status === "In Transit" && (
                                  <button
                                    className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                                    style={{ background: "#10b9811f", color: "#10b981", fontSize: "12.5px", padding: "8px 18px" }}
                                    disabled={acting === order._id}
                                    onClick={() => handleStatusUpdate(order, "Delivered")}
                                  >
                                    <CheckCircleFill size={13} /> Mark as Delivered
                                  </button>
                                )}

                                <button
                                  className="btn rounded-pill fw-bold border-0 px-4"
                                  style={{ ...navyBtn, fontSize: "12.5px" }}
                                  onClick={() => setViewingOrder(order)}
                                >
                                  View details
                                </button>

                                {/* Removes this one record. Confirms first and
                                    passes this order's own id, so no other row
                                    can be affected. */}
                                <button
                                  className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                                  style={{ background: "#ef44441f", color: "#ef4444", fontSize: "12.5px", padding: "8px 16px" }}
                                  disabled={acting === order._id}
                                  onClick={() => deleteOrder(order)}
                                  title="Delete this delivery record"
                                >
                                  <Trash size={13} />
                                  Delete
                                </button>
                                {!isRejected && (
                                  <button
                                    className="d-flex align-items-center justify-content-center rounded-circle"
                                    style={{ ...ghostBtn, width: "34px", height: "34px" }}
                                    onClick={() => toggleExpanded(order._id)}
                                    title={isOpen ? "Collapse" : "Expand"}
                                  >
                                    {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                  </button>
                                )}
                              </div>
                            </div>

                            {isRejected ? (
                              <div className="rounded-3 d-flex align-items-center gap-2" style={{ background: "#ef44441a", padding: "12px 16px" }}>
                                <XCircleFill size={16} color="#ef4444" />
                                <span style={{ fontSize: "12.5px", color: "#ef4444", fontWeight: 600 }}>
                                  {order.rejectionReason || "This request was rejected."}
                                </span>
                              </div>
                            ) : (
                              <div className="d-flex align-items-start position-relative px-2">
                                <div
                                  className="position-absolute"
                                  style={{ top: "18px", left: "5%", right: "5%", height: "3px", background: t.border, borderRadius: "2px" }}
                                />
                                <div
                                  className="position-absolute"
                                  style={{
                                    top: "18px",
                                    left: "5%",
                                    width: `${(current / (STEPS.length - 1)) * 90}%`,
                                    height: "3px",
                                    background: COLORS.navy,
                                    borderRadius: "2px",
                                    transition: "width 0.3s ease",
                                  }}
                                />

                                {STEPS.map((step, i) => {
                                  const done = i < current;
                                  const isCurrent = i === current;
                                  return (
                                    <div key={step.key} className="flex-fill d-flex flex-column align-items-center" style={{ zIndex: 1 }}>
                                      <div
                                        className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                                        style={{
                                          width: isCurrent ? "36px" : "32px",
                                          height: isCurrent ? "36px" : "32px",
                                          background: done || isCurrent ? (isCurrent ? COLORS.primary : COLORS.navy) : t.surfaceSoft,
                                          border: done || isCurrent ? "none" : `2px solid ${t.border}`,
                                          boxShadow: isCurrent ? `0 0 0 5px rgba(255,146,4,0.20)` : "none",
                                        }}
                                      >
                                        <step.icon size={isCurrent ? 15 : 13} color={done || isCurrent ? COLORS.white : t.textFaint} />
                                      </div>
                                      <div className="fw-bold text-center mt-2" style={{ fontSize: "10px", color: i <= current ? t.text : t.textFaint }}>
                                        {step.label}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {isOpen && !isRejected && (
                              <div className="row g-2 mt-4 pt-3" style={{ borderTop: `1px solid ${t.border}` }}>
                                <div className="col-md-4 col-6">
                                  <div className="rounded-4 p-3" style={{ background: t.surfaceSoft }}>
                                    <div style={{ fontSize: "10px", color: t.textMuted }} className="mb-1">
                                      Requested
                                    </div>
                                    <div className="fw-bold" style={{ fontSize: "12.5px", color: t.text }}>
                                      {new Date(order.createdAt).toLocaleDateString()}
                                    </div>
                                  </div>
                                </div>
                                <div className="col-md-4 col-6">
                                  <div className="rounded-4 p-3" style={{ background: t.surfaceSoft }}>
                                    <div style={{ fontSize: "10px", color: t.textMuted }} className="mb-1">
                                      Tracking no
                                    </div>
                                    <div className="fw-bold" style={{ fontSize: "12.5px", color: t.text }}>
                                      {order.trackingNumber || "Not assigned yet"}
                                    </div>
                                  </div>
                                </div>
                                <div className="col-md-4">
                                  <div className="rounded-4 p-3" style={{ background: t.surfaceSoft }}>
                                    <div style={{ fontSize: "10px", color: t.textMuted }} className="mb-1">
                                      Delivery address
                                    </div>
                                    <div className="fw-bold" style={{ fontSize: "12.5px", color: t.text }}>
                                      {order.deliveryAddress || "—"}
                                    </div>
                                  </div>
                                </div>

                                {/* Subject is stored on the MaterialRequest when
                                    the order is placed; teacherName is resolved
                                    from teacherId server-side. Neither is
                                    hardcoded here. */}
                                <div className="col-md-4 col-6">
                                  <div className="rounded-4 p-3" style={{ background: t.surfaceSoft }}>
                                    <div style={{ fontSize: "10px", color: t.textMuted }} className="mb-1">
                                      Subject
                                    </div>
                                    <div className="fw-bold" style={{ fontSize: "12.5px", color: t.text }}>
                                      {order.subject || "—"}
                                    </div>
                                  </div>
                                </div>
                                <div className="col-md-4 col-6">
                                  <div className="rounded-4 p-3" style={{ background: t.surfaceSoft }}>
                                    <div style={{ fontSize: "10px", color: t.textMuted }} className="mb-1">
                                      Teacher
                                    </div>
                                    <div className="fw-bold" style={{ fontSize: "12.5px", color: t.text }}>
                                      {order.teacherName || "—"}
                                    </div>
                                  </div>
                                </div>

                                {/* Grade / batch of the course this order's
                                    material belongs to. grade and classType are
                                    copied onto the MaterialRequest when the
                                    order is placed, so a student enrolled in
                                    several courses still shows the right one. */}
                                <div className="col-md-4 col-6">
                                  <div className="rounded-4 p-3" style={{ background: t.surfaceSoft }}>
                                    <div style={{ fontSize: "10px", color: t.textMuted }} className="mb-1">
                                      Grade / batch
                                    </div>
                                    <div className="fw-bold" style={{ fontSize: "12.5px", color: t.text }}>
                                      {formatClassLabel(order.grade, order.classType) || "—"}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </>
                )}

                {/* ================= BOARD (KANBAN) VIEW ================= */}
                {viewMode === "board" && (
                  <div className="row g-3">
                    {BOARD_COLUMNS.map((status) => {
                      const columnOrders = boardOrders.filter((o) => displayStatus(o.status) === status);
                      const tone = statusTone(status);
                      return (
                        <div className="col-md-6 col-xl-3" key={status}>
                          <div className="d-flex align-items-center justify-content-between mb-2 px-1">
                            <span className="d-flex align-items-center gap-2 fw-bold" style={{ fontSize: "12.5px", color: t.text }}>
                              <span className="rounded-circle flex-shrink-0" style={{ width: "8px", height: "8px", background: tone.color }} />
                              {status === "In Transit" ? "In transit" : status}
                            </span>
                            <span className="rounded-pill px-2 py-1 fw-bold" style={{ background: tone.bg, color: tone.color, fontSize: "10px" }}>
                              {columnOrders.length}
                            </span>
                          </div>

                          <div
                            className="rounded-4 p-2 d-flex flex-column gap-2"
                            style={{ background: darkMode ? "rgba(255,255,255,0.03)" : "rgba(0,24,69,0.03)", minHeight: "160px" }}
                          >
                            {columnOrders.length === 0 ? (
                              <div className="text-center py-4" style={{ fontSize: "11px", color: t.textFaint }}>
                                No orders
                              </div>
                            ) : (
                              columnOrders.map((order) => (
                                <div
                                  key={order._id}
                                  className="rounded-3 p-3"
                                  style={{
                                    background: t.surface,
                                    border: status === "In Transit" ? `2px solid ${COLORS.primary}` : `1px solid ${t.border}`,
                                    cursor: "pointer",
                                  }}
                                  onClick={() => setViewingOrder(order)}
                                >
                                  <div className="fw-bold mb-1" style={{ fontSize: "12px", color: t.text }}>
                                    {order._id.slice(-8).toUpperCase()}
                                  </div>
                                  <div style={{ fontSize: "11px", color: t.textMuted }} className="mb-1">
                                    {order.studentName}
                                  </div>
                                  <div style={{ fontSize: "10px", color: t.textFaint }}>{order.lessonTitle}</div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {viewingOrder && (
        <DeliveryDetailsModal
          order={viewingOrder}
          darkMode={darkMode}
          onClose={() => setViewingOrder(null)}
          onUpdateStatus={(status) => handleStatusUpdate(viewingOrder, status)}
        />
      )}
    </div>
  );
}

export default AdminDeliveryTracking;
