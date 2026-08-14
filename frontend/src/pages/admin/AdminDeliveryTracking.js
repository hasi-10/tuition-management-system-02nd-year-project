import React, { useState, useEffect, useMemo } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import DeliveryDetailsModal from "../../components/admin/DeliveryDetailsModal";
import API from "../../services/api";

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
const BOARD_COLUMNS = [...STEPS.map((s) => s.key), "Rejected"];

const stepIndex = (status) => {
  const i = STEPS.findIndex((s) => s.key === displayStatus(status));
  return i === -1 ? 0 : i;
};

function AdminDeliveryTracking() {
  const [darkMode, setDarkMode] = useState(false);
  const [search, setSearch] = useState("");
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

  const matchesQuery = (o) =>
    (o.studentName || "").toLowerCase().includes(search.toLowerCase()) ||
    (o.lessonTitle || "").toLowerCase().includes(search.toLowerCase()) ||
    (o.trackingNumber || "").toLowerCase().includes(search.toLowerCase());

  const filteredOrders = orders.filter(
    (o) => matchesQuery(o) && (statusTab === "All" || displayStatus(o.status) === statusTab)
  );
  const boardOrders = orders.filter(matchesQuery);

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

        <div className="col-lg-9 col-xl-10" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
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
                  placeholder="Search orders..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ ...fieldStyle, fontSize: "13.5px" }}
                />
              </div>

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
                            {tab}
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
                                <span className="fw-bold" style={{ fontSize: "14.5px", color: t.text }}>
                                  {order._id.slice(-8).toUpperCase()}
                                </span>
                                <span className="rounded-pill px-3 py-1 fw-bold" style={{ background: tone.bg, color: tone.color, fontSize: "10.5px" }}>
                                  {order.status}
                                </span>
                                <span style={{ fontSize: "12px", color: t.textMuted }}>
                                  {order.studentName} &middot; {order.lessonTitle}
                                </span>
                              </div>

                              <div className="d-flex align-items-center gap-2">
                                <button
                                  className="btn rounded-pill fw-bold border-0 px-4"
                                  style={{ ...navyBtn, fontSize: "12.5px" }}
                                  onClick={() => setViewingOrder(order)}
                                >
                                  View details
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
