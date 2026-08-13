import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";

import {
  BoxSeamFill,
  PersonFill,
  GeoAltFill,
  Truck,
  CalendarEvent,
  Hash,
  ArrowLeft,
  ArrowRepeat,
  Printer,
  Check2,
  PersonBadgeFill,
  BookFill,
  MortarboardFill,
} from "react-bootstrap-icons";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single primary action ("Update status") and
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

const STEPS = [
  { key: "Pending", label: "Order placed", desc: (order) => order.orderDate },
  { key: "Processing", label: "Processing", desc: () => "Package prepared for shipping" },
  { key: "In Transit", label: "In transit", desc: () => "Courier is delivering the package" },
  { key: "Delivered", label: "Delivered", desc: () => "Successfully delivered to the student" },
];

const stepIndex = (status) => {
  if (status === "Delivered") return 3;
  if (status === "In Transit") return 2;
  if (status === "Processing") return 1;
  return 0;
};

function DeliveryDetails() {
  const navigate = useNavigate();
  const location = useLocation();
  const order = location.state;
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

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

  if (!order) {
    return (
      <div className="container-fluid p-0" style={{ minHeight: "100vh", overflow: "hidden" }}>
        <div className="row g-0">
          <AdminSidebar />
          <div className="col-lg-9 col-xl-10" style={{ background: t.page, minHeight: "100vh" }}>
            <AdminTopNavbar title="Delivery details" subtitle="View complete order information" />
            <div className="container-fluid p-4">
              <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <Truck size={40} color={t.textFaint} className="mb-3" />
                <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                  No order selected
                </h6>
                <small style={{ color: t.textMuted }} className="d-block mb-3">
                  Open this page from an order's "View details" button.
                </small>
                <button
                  className="btn rounded-pill fw-bold"
                  style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` }}
                  onClick={() => navigate("/admin-delivery-tracking")}
                >
                  Back to delivery tracking
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const navyBtn = { background: darkMode ? "rgba(255,255,255,0.12)" : COLORS.navy, color: COLORS.white, border: "none" };
  const primaryBtn = { background: COLORS.primary, color: COLORS.white, border: "none", boxShadow: "0 6px 16px rgba(255,146,4,0.30)" };

  const statusTone = (status) => {
    if (status === "Delivered") return { bg: COLORS.navy, color: COLORS.white };
    if (status === "In Transit")
      return { bg: darkMode ? "rgba(255,255,255,0.16)" : "rgba(0,24,69,0.12)", color: darkMode ? COLORS.white : COLORS.navy };
    if (status === "Processing")
      return { bg: darkMode ? "rgba(255,255,255,0.10)" : "rgba(0,24,69,0.08)", color: darkMode ? COLORS.white : COLORS.navy };
    return { bg: t.surfaceSoft, color: t.textMuted, border: `1px solid ${t.border}` };
  };

  const tone = statusTone(order.status);
  const current = stepIndex(order.status);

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
    <div className="container-fluid p-0" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <div className="row g-0">
        <AdminSidebar />

        <div className="col-lg-9 col-xl-10" style={{ background: t.page, minHeight: "100vh" }}>
          <AdminTopNavbar title="Delivery details" subtitle="View complete order information" />

          <div className="container-fluid p-4">
            {/* ================= ORDER INFORMATION ================= */}
            <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
                <SectionTitle icon={BoxSeamFill} title="Order information" />
                <span
                  className="rounded-pill px-3 py-1 fw-bold"
                  style={{ background: tone.bg, color: tone.color, fontSize: "11px", border: tone.border }}
                >
                  {order.status}
                </span>
              </div>

              <div className="row">
                <div className="col-lg-6">
                  <InfoTile icon={Hash} label="Order ID" value={order.id} />
                  <InfoTile icon={Truck} label="Tracking number" value={order.tracking} />
                </div>
                <div className="col-lg-6">
                  <InfoTile icon={CalendarEvent} label="Order date" value={order.orderDate} />
                  <InfoTile icon={CalendarEvent} label="Expected delivery" value={order.expected} />
                </div>
              </div>

              <hr style={{ borderColor: t.border }} className="my-4" />

              <SectionTitle icon={PersonFill} title="Student details" />

              <div className="row">
                <div className="col-lg-6">
                  <InfoTile icon={PersonFill} label="Student name" value={order.student} />
                  <InfoTile icon={BoxSeamFill} label="Ordered material" value={order.item} />
                </div>
                <div className="col-lg-6">
                  <InfoTile icon={GeoAltFill} label="Delivery address" value="Colombo, Sri Lanka" />
                  <InfoTile icon={Hash} label="Phone" value="077 123 4567" />
                </div>
              </div>

              <hr style={{ borderColor: t.border }} className="my-4" />

              <SectionTitle icon={PersonBadgeFill} title="Teacher details" />

              <div className="row">
                <div className="col-lg-6">
                  <InfoTile icon={PersonBadgeFill} label="Teacher name" value={order.teacher || "Not assigned"} />
                  <InfoTile icon={BookFill} label="Subject" value={order.subject || "—"} />
                </div>
                <div className="col-lg-6">
                  <InfoTile icon={MortarboardFill} label="Class / grade" value={order.grade || "—"} />
                </div>
              </div>
            </div>

            {/* ================= DELIVERY PROGRESS ================= */}
            <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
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
                            background: done || isCurrent ? (isCurrent ? COLORS.primary : COLORS.navy) : t.surfaceSoft,
                            border: done || isCurrent ? "none" : `2px solid ${t.border}`,
                            boxShadow: isCurrent ? "0 0 0 5px rgba(255,146,4,0.20)" : "none",
                          }}
                        >
                          {(done || isCurrent) && (
                            <Check2 size={16} color={COLORS.white} />
                          )}
                        </div>
                        {i < STEPS.length - 1 && (
                          <div
                            style={{
                              width: "2px",
                              height: "38px",
                              background: i < current ? COLORS.navy : t.border,
                            }}
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                <div className="flex-grow-1">
                  {STEPS.map((step, i) => (
                    <div key={step.key} style={{ marginBottom: i < STEPS.length - 1 ? "26px" : 0 }}>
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

            {/* ================= ACTION BUTTONS ================= */}
            <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <div className="d-flex flex-wrap justify-content-end gap-3">
                <button
                  className="btn rounded-pill fw-bold px-4 d-flex align-items-center gap-2"
                  style={ghostBtn}
                  onClick={() => navigate(-1)}
                >
                  <ArrowLeft size={14} />
                  Back
                </button>

                <button
                  className="btn rounded-pill fw-bold px-4 border-0 d-flex align-items-center gap-2"
                  style={navyBtn}
                  onClick={() => window.print()}
                >
                  <Printer size={14} />
                  Print delivery slip
                </button>

                <button
                  className="btn rounded-pill fw-bold px-4 border-0 d-flex align-items-center gap-2"
                  style={primaryBtn}
                  onClick={() => alert("Status update feature will be connected to the database later.")}
                >
                  <ArrowRepeat size={14} />
                  Update status
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DeliveryDetails;