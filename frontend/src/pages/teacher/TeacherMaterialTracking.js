import React, { useState, useEffect } from "react";
import API from "../../services/api";
import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";
import {
  BoxSeamFill,
  HourglassSplit,
  Truck,
  CheckCircleFill,
  XCircleFill,
  Hash,
  Calendar3,
  UpcScan,
  MortarboardFill,
  Search,
} from "react-bootstrap-icons";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single headline stat (In transit). Navy is
// the real second accent — icons, text. Status/step colors (amber/blue/
// indigo/green/red) are the one place semantic color is used — matching
// the student-side tracking page so both sides of this feature look
// consistent.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// Same lifecycle as StudentMaterialTracking.js — a teacher reviews
// (Approve/Reject) a student's printed-copy request; once approved, the
// same record continues on as the delivery order (In transit onward).
const STEPS = [
  { key: "Pending", label: "Requested", icon: HourglassSplit, color: "#f59e0b" },
  { key: "Approved", label: "Approved", icon: CheckCircleFill, color: "#0ea5e9" },
  { key: "In Transit", label: "In transit", icon: Truck, color: "#8b5cf6" },
  { key: "Delivered", label: "Delivered", icon: CheckCircleFill, color: "#10b981" },
];

// Preparing/Dispatched were retired from the delivery UI — the visible
// pipeline is now Requested -> Approved -> In transit -> Delivered. UI-only:
// the backend still defines and accepts both stages, so an order saved
// before this change can still arrive with one of them; mapping it to the
// nearest surviving stage keeps it rendering sensibly instead of collapsing
// to step 0. Nothing here writes a status back — this page only ever calls
// the unchanged approve/reject endpoints.
const RETIRED_STAGES = { Preparing: "In Transit", Dispatched: "In Transit" };
const displayStatus = (status) => RETIRED_STAGES[status] || status;

const stepIndex = (status) => {
  const i = STEPS.findIndex((s) => s.key === displayStatus(status));
  return i === -1 ? 0 : i;
};

function TeacherMaterialTracking() {
  const [darkMode, setDarkMode] = useState(false);
  const [orders, setOrders] = useState([]);
  const [statusTab, setStatusTab] = useState("All");
  const [trackingSearch, setTrackingSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadOrders();
  }, []);

  // Real printed-copy requests from students enrolled in this teacher's
  // courses — students request, the teacher (or admin) approves/rejects
  // here, matching the actual Study Materials workflow.
  const loadOrders = async () => {
    setLoading(true);
    try {
      const email = localStorage.getItem("email");
      const teacherRes = await API.get(`/teachers/email/${email}`);
      const teacherId = teacherRes.data._id;

      const res = await API.get(`/material-requests/teacher/${teacherId}`);
      setOrders(res.data?.data || []);
    } catch (err) {
      console.log(err);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  // NOTE: there are deliberately no approve/reject handlers here. The admin
  // owns the entire delivery lifecycle (approve, reject, In Transit,
  // Delivered); a teacher only observes requests for their own materials.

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

  const navyBtn = { background: darkMode ? "rgba(255,255,255,0.12)" : COLORS.navy, color: COLORS.white, border: "none" };
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };

  const statusTone = (status) => STEPS.find((s) => s.key === displayStatus(status)) || STEPS[0];

  const STATUS_TABS = ["All", ...STEPS.map((s) => s.key), "Rejected"];
  // Status tab AND tracking-id search are applied together, so a teacher can
  // narrow to "In Transit" and then find one specific parcel within it.
  const trackingQuery = trackingSearch.trim().toLowerCase();
  const filteredOrders = orders.filter((o) => {
    const matchesStatus = statusTab === "All" || displayStatus(o.status) === statusTab;
    const matchesTracking =
      trackingQuery === "" || (o.trackingNumber || "").toLowerCase().includes(trackingQuery);
    return matchesStatus && matchesTracking;
  });

  const statCards = [
    { label: "Pending review", value: orders.filter((o) => o.status === "Pending").length, icon: HourglassSplit, color: "#f59e0b" },
    { label: "In transit", value: orders.filter((o) => displayStatus(o.status) === "In Transit").length, icon: Truck, highlight: true },
    { label: "Delivered", value: orders.filter((o) => o.status === "Delivered").length, icon: CheckCircleFill, color: "#10b981" },
    { label: "Rejected", value: orders.filter((o) => o.status === "Rejected").length, icon: XCircleFill, color: "#ef4444" },
  ];

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <TeacherSidebar />

      <div className="flex-grow-1" style={{ background: t.page, minHeight: "100vh", overflowY: "auto", height: "100vh" }}>
        <TeacherTopNavbar title="Delivery Tracking" />

        <div className="container-fluid p-4">
          {/* ================= STAT CARDS ================= */}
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
                  <div className="d-flex justify-content-between align-items-center">
                    <div>
                      <div style={{ fontSize: "12px", fontWeight: 600, color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted }} className="mb-2">
                        {card.label}
                      </div>
                      <h3 className="fw-bold mb-0" style={{ color: card.highlight ? COLORS.white : t.text }}>
                        {card.value}
                      </h3>
                    </div>
                    <div
                      className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                      style={{
                        width: "48px",
                        height: "48px",
                        background: card.highlight ? "rgba(255,255,255,0.20)" : `${card.color}1f`,
                      }}
                    >
                      <card.icon size={20} color={card.highlight ? COLORS.white : card.color} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* ================= STATUS FILTER TABS ================= */}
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

          {/* ================= TRACKING ID SEARCH =================
              Sits below the status tabs and narrows on the real
              trackingNumber stored on each MaterialRequest — the same value
              shown on the cards below. Matching is case-insensitive and
              partial, so a teacher can type "3F0B130" and still find
              "3F0B1302" without needing the full id. */}
          <div className="d-flex flex-wrap align-items-center gap-2 mb-4">
            <div className="position-relative" style={{ minWidth: 280 }}>
              <Search
                size={13}
                style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: t.textFaint }}
              />
              <input
                value={trackingSearch}
                onChange={(e) => setTrackingSearch(e.target.value)}
                placeholder="Search by Tracking ID (e.g. 3F0B1302)"
                style={{
                  width: "100%",
                  fontSize: 13,
                  color: t.text,
                  background: t.surfaceSoft,
                  border: `1px solid ${t.border}`,
                  borderRadius: 999,
                  padding: "9px 14px 9px 34px",
                  outline: "none",
                }}
              />
            </div>

            {trackingSearch.trim() !== "" && (
              <button
                className="btn rounded-pill fw-bold border-0"
                style={{ fontSize: 12, padding: "8px 16px", ...ghostBtn }}
                onClick={() => setTrackingSearch("")}
              >
                Clear
              </button>
            )}

            <span className="ms-auto" style={{ fontSize: 11.5, color: t.textMuted }}>
              Showing {filteredOrders.length} of {orders.length}
            </span>
          </div>

          {/* ================= ORDERS ================= */}
          {loading ? (
            <div className="text-center py-5" style={{ color: t.textMuted, fontSize: 13 }}>Loading…</div>
          ) : filteredOrders.length === 0 ? (
            <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <BoxSeamFill size={40} color={t.textFaint} className="mb-3" />
              <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                No requests found
              </h6>
              <small style={{ color: t.textMuted }}>Try a different status filter.</small>
            </div>
          ) : (
            filteredOrders.map((order) => {
              const isRejected = order.status === "Rejected";
              const isPending = order.status === "Pending";
              const current = stepIndex(order.status);
              const tone = statusTone(order.status);

              return (
                <div key={order._id} className="rounded-4 p-4 mb-3" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <span className="fw-bold" style={{ fontSize: "14.5px", color: t.text }}>
                        {order.lessonTitle}
                      </span>
                      <span style={{ fontSize: "12px", color: t.textMuted }}>· {order.studentName}</span>

                      <span
                        className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1"
                        style={{
                          background: darkMode ? "rgba(255,255,255,0.10)" : "rgba(0,24,69,0.08)",
                          color: darkMode ? COLORS.white : COLORS.navy,
                          fontSize: "10.5px",
                        }}
                      >
                        <MortarboardFill size={10} />
                        {order.classType ? `${order.grade} – ${order.classType}` : order.grade}
                      </span>

                      <span
                        className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1"
                        style={{ background: isRejected ? "#ef44441f" : `${tone.color}1f`, color: isRejected ? "#ef4444" : tone.color, fontSize: "10.5px" }}
                      >
                        {isRejected ? <XCircleFill size={10} /> : <tone.icon size={10} />}
                        {order.status}
                      </span>
                    </div>

                    <div className="d-flex flex-wrap align-items-center gap-3" style={{ fontSize: "12px", color: t.textMuted }}>
                      <span className="d-flex align-items-center gap-1">
                        <Hash size={12} />
                        {order._id.slice(-8).toUpperCase()}
                      </span>
                      {order.trackingNumber && (
                        <span className="d-flex align-items-center gap-1">
                          <UpcScan size={12} />
                          {order.trackingNumber}
                        </span>
                      )}
                      <span className="d-flex align-items-center gap-1">
                        <Calendar3 size={12} />
                        Requested {new Date(order.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {isPending ? (
                    /* Read-only for a teacher: the admin owns the whole
                       delivery process, including approval. A teacher sees
                       that a request has come in for their material, and
                       follows it, but never acts on it. */
                    <div className="rounded-3 d-flex align-items-center gap-2" style={{ background: t.surfaceSoft, padding: "12px 16px" }}>
                      <HourglassSplit size={16} color="#f59e0b" />
                      <span style={{ fontSize: "12.5px", color: t.textMuted, fontWeight: 600 }}>
                        Waiting for admin approval.
                      </span>
                    </div>
                  ) : isRejected ? (
                    <div className="rounded-3 d-flex align-items-center gap-2" style={{ background: "#ef44441a", padding: "12px 16px" }}>
                      <XCircleFill size={16} color="#ef4444" />
                      <span style={{ fontSize: "12.5px", color: "#ef4444", fontWeight: 600 }}>
                        {order.rejectionReason || "This request was rejected."}
                      </span>
                    </div>
                  ) : (
                    /* Progress timeline */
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
                          background: STEPS[current].color,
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
                                background: done || isCurrent ? step.color : t.surfaceSoft,
                                border: done || isCurrent ? "none" : `2px solid ${t.border}`,
                                boxShadow: isCurrent ? `0 0 0 5px ${step.color}33` : "none",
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
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export default TeacherMaterialTracking;
