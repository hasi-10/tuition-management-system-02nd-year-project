import React from "react";
import {
  XLg,
  BoxSeamFill,
  PersonFill,
  GeoAltFill,
  Truck,
  CalendarEvent,
  Hash,
  Printer,
  ArrowRepeat,
  Check2,
  BookFill,
  MortarboardFill,
  XCircleFill,
} from "react-bootstrap-icons";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single primary action ("Advance status") and
// the current step's ring in the delivery progress timeline. Navy is the
// real second accent — icon tiles, status badge, completed steps, the
// Print button. No bootstrap success/primary/warning/danger, no black,
// no emoji.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// Same lifecycle as AdminDeliveryTracking.js — this record IS the
// delivery order once approved (backend/models/MaterialRequest.js), no
// separate collection to keep in sync.
const STEPS = [
  { key: "Pending", label: "Requested", desc: (order) => `Requested ${new Date(order.createdAt).toLocaleDateString()}` },
  { key: "Approved", label: "Approved", desc: () => "Reviewed and approved" },
  { key: "In Transit", label: "In transit", desc: () => "Courier is delivering the package" },
  { key: "Delivered", label: "Delivered", desc: (order) => (order.deliveredDate ? `Delivered ${new Date(order.deliveredDate).toLocaleDateString()}` : "Successfully delivered to the student") },
];

// Preparing/Dispatched were retired from this UI — see the same note in
// pages/admin/AdminDeliveryTracking.js. Display-only mapping; the backend
// still accepts both stages and nothing here writes them back.
const RETIRED_STAGES = { Preparing: "In Transit", Dispatched: "In Transit" };
const displayStatus = (status) => RETIRED_STAGES[status] || status;

const stepIndex = (status) => {
  const i = STEPS.findIndex((s) => s.key === displayStatus(status));
  return i === -1 ? 0 : i;
};

// The stages this modal offers to advance an order to. Pending->Approved is
// done via the separate approve/reject actions elsewhere, not here. With
// Preparing/Dispatched retired, Approved now advances straight to In Transit.
// The endpoint (PUT /material-requests/:id/status) is unchanged and still
// accepts the retired stages — this UI simply no longer offers them.
const ADVANCEABLE = ["In Transit", "Delivered"];

function DeliveryDetailsModal({ order, darkMode, onClose, onUpdateStatus }) {
  const t = {
    surface: darkMode ? COLORS.navy : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.06)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "rgba(0,24,69,0.35)",
  };

  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const navyBtn = { background: darkMode ? "rgba(255,255,255,0.12)" : COLORS.navy, color: COLORS.white, border: "none" };
  const primaryBtn = { background: COLORS.primary, color: COLORS.white, border: "none", boxShadow: "0 6px 16px rgba(255,146,4,0.30)" };

  const statusTone = (rawStatus) => {
    const status = displayStatus(rawStatus);
    if (status === "Delivered") return { bg: "#10b9811f", color: "#10b981" };
    if (status === "In Transit") return { bg: "#8b5cf61f", color: "#8b5cf6" };
    if (status === "Approved") return { bg: "#0ea5e91f", color: "#0ea5e9" };
    if (status === "Rejected") return { bg: "#ef44441f", color: "#ef4444" };
    return { bg: "#f59e0b1f", color: "#f59e0b" }; // Pending
  };

  const isRejected = order.status === "Rejected";
  const tone = statusTone(order.status);
  const current = stepIndex(order.status);
  const nextStep = ADVANCEABLE.find((s) => stepIndex(s) > current);

  const InfoTile = ({ icon: Icon, label, value }) => (
    <div className="rounded-4 p-3 mb-2" style={{ background: t.surfaceSoft }}>
      <div className="d-flex align-items-center gap-2 mb-1" style={{ fontSize: "10.5px", color: t.textMuted }}>
        <Icon size={12} />
        {label}
      </div>
      <div className="fw-bold" style={{ fontSize: "13.5px", color: t.text }}>
        {value}
      </div>
    </div>
  );

  const SectionTitle = ({ icon: Icon, title }) => (
    <div className="d-flex align-items-center gap-2 mb-4">
      <div
        className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
        style={{ width: "36px", height: "36px", background: t.surfaceSoft }}
      >
        <Icon size={16} color={COLORS.navy} />
      </div>
      <h5 className="fw-bold mb-0" style={{ color: t.text }}>
        {title}
      </h5>
    </div>
  );

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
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
          maxWidth: "720px",
          maxHeight: "88vh",
          overflowY: "auto",
          boxShadow: "0 20px 50px rgba(0,24,69,0.25)",
        }}
      >
        <div
          className="d-flex justify-content-between align-items-center px-4 py-3"
          style={{ borderBottom: `1px solid ${t.border}`, position: "sticky", top: 0, background: t.surface, zIndex: 1 }}
        >
          <h6 className="fw-bold mb-0" style={{ color: t.text }}>
            Delivery details
          </h6>
          <button
            onClick={onClose}
            className="d-flex align-items-center justify-content-center border-0"
            style={{ width: "30px", height: "30px", borderRadius: "50%", background: t.surfaceSoft, color: t.text }}
          >
            <XLg size={13} />
          </button>
        </div>

        <div className="p-4">
          {/* ================= ORDER INFORMATION ================= */}
          <div className="rounded-4 p-4 mb-4" style={{ background: t.surfaceSoft }}>
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
              <SectionTitle icon={BoxSeamFill} title="Order information" />
              <span
                className="rounded-pill px-3 py-1 fw-bold"
                style={{ background: tone.bg, color: tone.color, fontSize: "11px" }}
              >
                {displayStatus(order.status)}
              </span>
            </div>

            <div className="row">
              <div className="col-lg-6">
                <InfoTile icon={Hash} label="Order ID" value={order._id.slice(-8).toUpperCase()} />
                <InfoTile icon={Truck} label="Tracking number" value={order.trackingNumber || "Not assigned yet"} />
              </div>
              <div className="col-lg-6">
                <InfoTile icon={CalendarEvent} label="Requested" value={new Date(order.createdAt).toLocaleDateString()} />
                <InfoTile icon={CalendarEvent} label="Delivered" value={order.deliveredDate ? new Date(order.deliveredDate).toLocaleDateString() : "—"} />
              </div>
            </div>

            <hr style={{ borderColor: t.border }} className="my-4" />

            <SectionTitle icon={PersonFill} title="Student details" />

            <div className="row">
              <div className="col-lg-6">
                <InfoTile icon={PersonFill} label="Student name" value={order.studentName} />
                <InfoTile icon={BoxSeamFill} label="Ordered material" value={order.lessonTitle} />
              </div>
              <div className="col-lg-6">
                <InfoTile icon={GeoAltFill} label="Delivery address" value={order.deliveryAddress || "Not on file"} />
                <InfoTile icon={BookFill} label="Subject" value={order.subject || "—"} />
              </div>
            </div>

            <hr style={{ borderColor: t.border }} className="my-4" />

            <InfoTile icon={MortarboardFill} label="Class / grade" value={order.classType ? `${order.grade} – ${order.classType}` : order.grade || "—"} />
          </div>

          {/* ================= DELIVERY PROGRESS ================= */}
          {isRejected ? (
            <div className="rounded-4 p-4 mb-4 d-flex align-items-center gap-3" style={{ background: "#ef44441a" }}>
              <XCircleFill size={22} color="#ef4444" />
              <div>
                <div className="fw-bold" style={{ color: "#ef4444", fontSize: "14px" }}>Request rejected</div>
                <div style={{ color: t.textMuted, fontSize: "12.5px" }}>{order.rejectionReason || "No reason given."}</div>
              </div>
            </div>
          ) : (
            <div className="rounded-4 p-4 mb-4" style={{ background: t.surfaceSoft }}>
              <SectionTitle icon={Truck} title="Delivery progress" />

              <div className="d-flex">
                <div className="d-flex flex-column align-items-center me-3">
                  {STEPS.map((step, i) => {
                    const done = i < current;
                    const isCurrent = i === current;
                    return (
                      <React.Fragment key={step.key}>
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                          style={{
                            width: "36px",
                            height: "36px",
                            background: done || isCurrent ? (isCurrent ? COLORS.primary : COLORS.navy) : t.surface,
                            border: done || isCurrent ? "none" : `2px solid ${t.border}`,
                            boxShadow: isCurrent ? "0 0 0 5px rgba(255,146,4,0.20)" : "none",
                          }}
                        >
                          {(done || isCurrent) && <Check2 size={16} color={COLORS.white} />}
                        </div>
                        {i < STEPS.length - 1 && (
                          <div style={{ width: "2px", height: "30px", background: i < current ? COLORS.navy : t.border }} />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                <div className="flex-grow-1">
                  {STEPS.map((step, i) => (
                    <div key={step.key} style={{ marginBottom: i < STEPS.length - 1 ? "20px" : 0 }}>
                      <h6 className="fw-bold mb-1" style={{ color: i <= current ? t.text : t.textFaint, fontSize: "14px" }}>
                        {step.label}
                      </h6>
                      <small style={{ color: t.textFaint, fontSize: "12px" }}>
                        {i <= current ? step.desc(order) : "Pending"}
                      </small>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ================= ACTION BUTTONS ================= */}
          <div className="d-flex flex-wrap justify-content-end gap-2">
            <button
              className="btn rounded-pill fw-bold px-4 d-flex align-items-center gap-2"
              style={ghostBtn}
              onClick={onClose}
            >
              Close
            </button>

            <button
              className="btn rounded-pill fw-bold px-4 border-0 d-flex align-items-center gap-2"
              style={navyBtn}
              onClick={() => window.print()}
            >
              <Printer size={14} />
              Print delivery slip
            </button>

            {!isRejected && order.status !== "Pending" && nextStep && (
              <button
                className="btn rounded-pill fw-bold px-4 border-0 d-flex align-items-center gap-2"
                style={primaryBtn}
                onClick={() => onUpdateStatus(nextStep)}
              >
                <ArrowRepeat size={14} />
                Mark as {nextStep}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default DeliveryDetailsModal;
