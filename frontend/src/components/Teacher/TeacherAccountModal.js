import React, { useEffect, useState } from "react";
import { Gear, Save, XLg, CheckCircleFill, Pencil } from "react-bootstrap-icons";
import API from "../../services/api";

// Brand palette — matches TeacherSettings.js
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

const EMPTY_FORM = { fullName: "", phone: "", address: "", email: "", subject: "" };

const ACCOUNT_FIELDS = [
  { name: "fullName", label: "Full name", type: "text" },
  { name: "phone", label: "Phone number", type: "text" },
  { name: "address", label: "Address", type: "text" },
  { name: "email", label: "Email address", type: "email" },
  { name: "subject", label: "Subject", type: "text" },
];

/**
 * TeacherAccountModal
 *
 * Popup version of the old "Account settings" card from TeacherSettings.js.
 * Fetches the teacher's own profile whenever it's opened.
 *
 * Usage:
 *   <TeacherAccountModal show={showAccountModal} onClose={() => setShowAccountModal(false)} />
 */
function TeacherAccountModal({ show, onClose }) {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [mode, setMode] = useState("view"); // "view" | "edit"

  useEffect(() => {
    if (!show) return;

    setSaved(false);
    setMode("view");

    const email = localStorage.getItem("email");
    if (!email) return;

    setLoading(true);
    API.get(`/profile/${email}`)
      .then((res) => {
        if (res.data.data) {
          setFormData((prev) => ({
            fullName: res.data.data.fullName || prev.fullName,
            phone: res.data.data.phone || prev.phone,
            address: res.data.data.address || prev.address,
            email: res.data.data.email || prev.email,
            subject: res.data.data.subject || prev.subject,
          }));
        }
      })
      .catch((error) => console.log(error))
      .finally(() => setLoading(false));
  }, [show]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    if (show) document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [show, onClose]);

  if (!show) return null;

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Replace with your actual API endpoint
      // await API.put("/teacher/settings", formData);
      await new Promise((resolve) => setTimeout(resolve, 1000));
      setSaving(false);
      setSaved(true);
      setTimeout(() => onClose?.(), 1400);
    } catch (error) {
      console.error("Error saving settings:", error);
      alert("Failed to save settings. Please try again.");
      setSaving(false);
    }
  };

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1050,
        background: "rgba(0, 24, 69, 0.45)",
        backdropFilter: "blur(3px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="rounded-4 og-account-modal"
        style={{
          background: COLORS.white,
          width: "100%",
          maxWidth: "620px",
          maxHeight: "90vh",
          overflowY: "auto",
          boxShadow: "0 24px 60px rgba(0,24,69,0.28)",
          animation: "accountModalPop 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
        }}
      >
        {/* Header */}
        <div
          className="position-relative d-flex align-items-center gap-3 px-4 py-4"
          style={{
            background: `linear-gradient(135deg, ${COLORS.navy} 0%, #002563 100%)`,
            borderRadius: "1rem 1rem 0 0",
          }}
        >
          <div
            className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
            style={{ width: "40px", height: "40px", background: "rgba(255,255,255,0.14)" }}
          >
            <Gear size={18} color={COLORS.white} />
          </div>
          <div>
            <div className="fw-bold" style={{ color: COLORS.white, fontSize: "18px" }}>
              Account settings
            </div>
            <div style={{ color: "rgba(255,255,255,0.7)", fontSize: "13px" }}>
              {mode === "edit" ? "Update your account information" : "Your account information"}
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close"
            className="og-account-close d-flex align-items-center justify-content-center border-0 position-absolute"
            style={{
              top: "16px",
              right: "16px",
              width: "34px",
              height: "34px",
              borderRadius: "50%",
              background: "rgba(255,255,255,0.12)",
              color: COLORS.white,
            }}
          >
            <XLg size={14} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4">
          {saved ? (
            <div className="text-center py-4 og-account-saved">
              <div
                className="d-inline-flex align-items-center justify-content-center rounded-circle mb-3"
                style={{ width: "56px", height: "56px", background: "rgba(16,185,129,0.14)" }}
              >
                <CheckCircleFill size={28} color="#10b981" />
              </div>
              <h6 className="fw-bold mb-1" style={{ color: COLORS.navy }}>
                Saved successfully!
              </h6>
              <p className="mb-0" style={{ color: "rgba(0,24,69,0.55)", fontSize: "13px" }}>
                Your account settings have been updated.
              </p>
            </div>
          ) : loading ? (
            <div className="text-center py-4" style={{ color: COLORS.navy, fontSize: "14px" }}>
              Loading your profile...
            </div>
          ) : mode === "view" ? (
            <>
              <div className="mb-4">
                {ACCOUNT_FIELDS.map((field, i) => (
                  <div
                    key={field.name}
                    className="d-flex justify-content-between align-items-center py-2"
                    style={{
                      borderBottom: i < ACCOUNT_FIELDS.length - 1 ? "1px solid rgba(0,24,69,0.08)" : "none",
                    }}
                  >
                    <span style={{ fontSize: "12.5px", color: "rgba(0,24,69,0.55)" }}>{field.label}</span>
                    <span className="fw-bold text-end" style={{ fontSize: "13.5px", color: COLORS.navy }}>
                      {formData[field.name] || "-"}
                    </span>
                  </div>
                ))}
              </div>

              <div className="d-flex gap-2">
                <button
                  className="og-account-btn fw-bold rounded-pill border-0 flex-grow-1 d-flex align-items-center justify-content-center gap-2"
                  style={{
                    background: COLORS.primary,
                    color: COLORS.white,
                    padding: "12px 0",
                    fontSize: "14px",
                    boxShadow: "0 6px 16px rgba(255,146,4,0.35)",
                  }}
                  onClick={() => setMode("edit")}
                >
                  <Pencil size={14} />
                  Edit details
                </button>
                <button
                  className="og-account-btn fw-bold rounded-pill border-0 flex-grow-1"
                  style={{ background: COLORS.bg, color: COLORS.navy, padding: "12px 0", fontSize: "14px" }}
                  onClick={onClose}
                >
                  Close
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="row g-3 mb-4">
                {ACCOUNT_FIELDS.map((field) => (
                  <div className="col-md-6" key={field.name}>
                    <label
                      className="fw-bold mb-2 d-block"
                      style={{ fontSize: "13px", color: COLORS.navy }}
                    >
                      {field.label}
                    </label>
                    <input
                      type={field.type}
                      name={field.name}
                      className="form-control rounded-pill"
                      value={formData[field.name]}
                      onChange={handleChange}
                      style={{ background: COLORS.bg, color: COLORS.navy, border: "1px solid rgba(0,24,69,0.10)" }}
                    />
                  </div>
                ))}
              </div>

              <div className="d-flex gap-2">
                <button
                  className="og-account-btn fw-bold rounded-pill border-0 flex-grow-1 d-flex align-items-center justify-content-center gap-2"
                  disabled={saving}
                  style={{
                    background: COLORS.primary,
                    color: COLORS.white,
                    padding: "12px 0",
                    fontSize: "14px",
                    opacity: saving ? 0.7 : 1,
                    boxShadow: saving ? "none" : "0 6px 16px rgba(255,146,4,0.35)",
                  }}
                  onClick={handleSave}
                >
                  {saving ? (
                    "Saving..."
                  ) : (
                    <>
                      <Save size={15} />
                      Save changes
                    </>
                  )}
                </button>
                <button
                  className="og-account-btn fw-bold rounded-pill border-0 flex-grow-1"
                  disabled={saving}
                  style={{ background: COLORS.bg, color: COLORS.navy, padding: "12px 0", fontSize: "14px" }}
                  onClick={() => setMode("view")}
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <style>{`
        @keyframes accountModalPop {
          from { opacity: 0; transform: scale(0.94) translateY(8px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .og-account-saved { animation: accountModalPop 0.25s cubic-bezier(0.16, 1, 0.3, 1); }
        .og-account-close { transition: background 0.15s ease; }
        .og-account-close:hover { background: rgba(255,255,255,0.22) !important; }
        .og-account-btn { transition: transform 0.15s ease, opacity 0.15s ease; }
        .og-account-btn:not(:disabled):hover { transform: translateY(-1px); }
        .og-account-modal::-webkit-scrollbar { width: 8px; }
        .og-account-modal::-webkit-scrollbar-thumb { background: rgba(0,24,69,0.15); border-radius: 8px; }
      `}</style>
    </div>
  );
}

export default TeacherAccountModal;
