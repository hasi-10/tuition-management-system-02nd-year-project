import React, { useState, useEffect } from "react";
import API from "../services/api";
import StudentSidebar from "../components/StudentSlidebar";
import StudentTopBar from "../components/StudentTopBar";
import {
  BoxSeamFill,
  HourglassSplit,
  CheckCircleFill,
  XCircleFill,
  Truck,
  Hash,
  Calendar3,
  UpcScan,
  Search,
} from "react-bootstrap-icons";
import { formatClassLabel } from "../utils/classLevels";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single headline stat (In transit) and the
// current step's ring in each request's progress timeline. Navy is the
// real second accent — icons, text. Status/step colors (amber/blue/indigo/
// green/red) are the one place semantic color is used, since a delivery
// stage genuinely needs to read as a distinct stage.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// The lifecycle a MaterialRequest is shown as going through (backend/models/
// MaterialRequest.js) — Pending/Approved review, then In transit onward is
// delivery tracking on that same record (reused, not a second collection).
// Rejected is a terminal branch, shown separately rather than forced into
// this linear stepper.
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
// to step 0. This page is read-only and never writes a status back.
const RETIRED_STAGES = { Preparing: "In Transit", Dispatched: "In Transit" };
const displayStatus = (status) => RETIRED_STAGES[status] || status;

const stepIndex = (status) => {
  const i = STEPS.findIndex((s) => s.key === displayStatus(status));
  return i === -1 ? 0 : i;
};

function StudentMaterialTracking() {
  const [darkMode, setDarkMode] = useState(false);
  const [student] = useState({ fullName: "", profileImage: "" });
  const [orders, setOrders] = useState([]);
  const [statusTab, setStatusTab] = useState("All");
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [gradeFilter, setGradeFilter] = useState("All");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadOrders();
  }, []);

  // Real printed-material requests for this student — the same
  // MaterialRequest record IS the delivery order once approved, so this
  // is the single source of truth (no separate deliveries collection).
  const loadOrders = async () => {
    setLoading(true);
    try {
      const studentId = localStorage.getItem("userId");
      const res = await API.get(`/material-requests/student/${studentId}`);
      setOrders(res.data?.data || []);
    } catch (err) {
      console.log(err);
      setOrders([]);
    } finally {
      setLoading(false);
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

  const navyBtn = { background: darkMode ? "rgba(255,255,255,0.12)" : COLORS.navy, color: COLORS.white, border: "none" };
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };

  const statusTone = (status) => STEPS.find((s) => s.key === displayStatus(status)) || STEPS[0];

  const STATUS_TABS = ["All", ...STEPS.map((s) => s.key), "Rejected"];

  // Only the values that actually occur in this student's own requests, so a
  // dropdown can never offer something that yields nothing.
  const subjectOptions = [...new Set(orders.map((o) => o.subject).filter(Boolean))].sort();
  const gradeOptions = [
    ...new Set(orders.map((o) => formatClassLabel(o.grade, o.classType)).filter(Boolean)),
  ].sort();

  const q = search.trim().toLowerCase();
  const filteredOrders = orders.filter((o) => {
    const matchesStatus = statusTab === "All" || displayStatus(o.status) === statusTab;
    const matchesSearch =
      q === "" ||
      (o.lessonTitle || "").toLowerCase().includes(q) ||
      (o.trackingNumber || "").toLowerCase().includes(q);
    const matchesSubject = subjectFilter === "All" || (o.subject || "") === subjectFilter;
    const matchesGrade =
      gradeFilter === "All" || formatClassLabel(o.grade, o.classType) === gradeFilter;
    // Every filter is ANDed, so they combine.
    return matchesStatus && matchesSearch && matchesSubject && matchesGrade;
  });

  const statCards = [
    { label: "Pending", value: orders.filter((o) => o.status === "Pending").length, icon: HourglassSplit, color: "#f59e0b" },
    { label: "In transit", value: orders.filter((o) => displayStatus(o.status) === "In Transit").length, icon: Truck, highlight: true },
    { label: "Delivered", value: orders.filter((o) => o.status === "Delivered").length, icon: CheckCircleFill, color: "#10b981" },
    { label: "Rejected", value: orders.filter((o) => o.status === "Rejected").length, icon: XCircleFill, color: "#ef4444" },
  ];

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <StudentSidebar />

      <div className="flex-grow-1" style={{ background: t.page, minHeight: "100vh", overflowY: "auto", height: "100vh" }}>
        <div className="px-5">
          <StudentTopBar darkMode={darkMode} student={student} title="Material tracking" subtitle="Track your requested printed materials" />
        </div>

        <div className="container-fluid px-5 pt-4 pb-5">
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

          {/* ================= FILTERS =================
              Search + subject + grade, combined with the status tabs below.
              All three read the fields already stored on each request, so no
              extra request and no second dataset. */}
          <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
            <div className="position-relative flex-grow-1" style={{ minWidth: 240, maxWidth: 380 }}>
              <Search
                className="position-absolute"
                size={14}
                style={{ top: "50%", left: 16, transform: "translateY(-50%)", color: t.textMuted }}
              />
              <input
                type="text"
                className="form-control rounded-pill ps-5 py-2"
                placeholder="Search material or tracking number…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ background: t.surface, border: `1px solid ${t.border}`, color: t.text, fontSize: 13 }}
              />
            </div>

            <select
              className="form-select rounded-pill py-2"
              style={{ background: t.surface, border: `1px solid ${t.border}`, color: t.text, fontSize: 13, minWidth: 160, maxWidth: 200 }}
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="Filter by subject"
            >
              <option value="All">All subjects</option>
              {subjectOptions.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <select
              className="form-select rounded-pill py-2"
              style={{ background: t.surface, border: `1px solid ${t.border}`, color: t.text, fontSize: 13, minWidth: 175, maxWidth: 220 }}
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              aria-label="Filter by grade or batch"
            >
              <option value="All">All grades / batches</option>
              {gradeOptions.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>

            {(search.trim() !== "" || subjectFilter !== "All" || gradeFilter !== "All") && (
              <button
                className="btn btn-sm rounded-pill fw-bold border-0"
                style={{ fontSize: 12, padding: "8px 16px", ...ghostBtn }}
                onClick={() => { setSearch(""); setSubjectFilter("All"); setGradeFilter("All"); }}
              >
                Clear
              </button>
            )}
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

          {/* ================= ORDERS ================= */}
          {loading ? (
            <div className="text-center py-5" style={{ color: t.textMuted, fontSize: 13 }}>Loading…</div>
          ) : filteredOrders.length === 0 ? (
            <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <BoxSeamFill size={40} color={t.textFaint} className="mb-3" />
              <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                No requests found
              </h6>
              <small style={{ color: t.textMuted }}>Request a printed copy from a lesson's Study Materials page.</small>
            </div>
          ) : (
            filteredOrders.map((order) => {
              const isRejected = order.status === "Rejected";
              const current = stepIndex(order.status);
              const tone = statusTone(order.status);

              return (
                <div key={order._id} className="rounded-4 p-4 mb-3" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <span className="fw-bold" style={{ fontSize: "14.5px", color: t.text }}>
                        {order.lessonTitle}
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

                  {isRejected ? (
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

export default StudentMaterialTracking;
