import React, { useState, useEffect } from "react";
import { validatePassword } from "../../utils/passwordValidator";

import {
  PersonCircle,
  ShieldLockFill,
  CheckCircleFill,
  XCircleFill,
} from "react-bootstrap-icons";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single primary action ("Change password").
// Navy is the real second accent — section icons and every satisfied
// password rule. Unsatisfied rules use a faint/muted tone (not red) so
// the checklist stays informative without semantic alarm colors. No
// bootstrap primary/danger/success, no black, no emoji.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function AdminProfile() {
  const [darkMode, setDarkMode] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const passwordValidation = validatePassword(newPassword);

  const [showPasswordRules, setShowPasswordRules] = useState(false);
  const [showConfirmStatus, setShowConfirmStatus] = useState(false);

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

  const fieldStyle = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const primaryBtn = { background: COLORS.primary, color: COLORS.white, border: "none", boxShadow: "0 6px 16px rgba(255,146,4,0.30)" };

  const SectionHeader = ({ icon: Icon, title, subtitle }) => (
    <div className="d-flex align-items-center gap-2 mb-4">
      <div
        className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
        style={{ width: "36px", height: "36px", background: t.surfaceSoft }}
      >
        <Icon size={16} color={COLORS.navy} />
      </div>
      <div>
        <h6 className="fw-bold mb-0" style={{ color: t.text }}>
          {title}
        </h6>
        {subtitle && (
          <small style={{ color: t.textMuted, fontSize: "12px" }}>
            {subtitle}
          </small>
        )}
      </div>
    </div>
  );

  const profileFields = [
    { label: "Full name", defaultValue: "System Administrator" },
    { label: "Email", defaultValue: "admin@gmail.com" },
    { label: "Phone number", defaultValue: "0771234567" },
    { label: "Username", defaultValue: "admin" },
  ];

  const ruleRow = (satisfied, label) => (
    <div className="d-flex align-items-center gap-2 mb-1">
      {satisfied ? (
        <CheckCircleFill size={13} color={COLORS.navy} />
      ) : (
        <XCircleFill size={13} color={t.textFaint} />
      )}
      <span style={{ fontSize: "12.5px", color: satisfied ? t.text : t.textFaint }}>{label}</span>
    </div>
  );

  return (
    <div className="container-fluid p-0" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <div className="row g-0">
        <AdminSidebar />

        <div className="col-lg-9 col-xl-10" style={{ background: t.page, minHeight: "100vh" }}>
          <AdminTopNavbar title="My profile" subtitle="Manage your personal information and security" />

          <div className="container-fluid p-4">
            {/* ================= PROFILE ================= */}
            <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <SectionHeader icon={PersonCircle} title="Administrator profile" subtitle="Your personal account information" />

              <div className="row">
                {profileFields.map((field) => (
                  <div className="col-md-6 mb-3" key={field.label}>
                    <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                      {field.label}
                    </label>
                    <input className="form-control rounded-pill" defaultValue={field.defaultValue} style={fieldStyle} />
                  </div>
                ))}
              </div>
            </div>

            {/* ================= SECURITY ================= */}
            <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <SectionHeader icon={ShieldLockFill} title="Security settings" subtitle="Update your account password" />

              <div className="row">
                <div className="col-md-4 mb-3">
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                    Current password
                  </label>
                  <input
                    type="password"
                    className="form-control rounded-pill"
                    placeholder="********"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    style={fieldStyle}
                  />
                </div>

                <div className="col-md-4 mb-3">
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                    New password
                  </label>
                  <input
                    type="password"
                    className="form-control rounded-pill"
                    placeholder="********"
                    value={newPassword}
                    onFocus={() => setShowPasswordRules(true)}
                    onBlur={() => {
                      if (!newPassword) setShowPasswordRules(false);
                    }}
                    onChange={(e) => setNewPassword(e.target.value)}
                    style={fieldStyle}
                  />

                  {showPasswordRules && (
                    <div className="rounded-4 p-3 mt-2" style={{ background: t.surfaceSoft }}>
                      {ruleRow(passwordValidation.rules.length, "8–20 characters")}
                      {ruleRow(passwordValidation.rules.upper, "At least 1 uppercase letter")}
                      {ruleRow(passwordValidation.rules.lower, "At least 1 lowercase letter")}
                      {ruleRow(passwordValidation.rules.number, "At least 1 number")}
                      {ruleRow(passwordValidation.rules.symbol, "At least 1 special character")}
                    </div>
                  )}
                </div>

                <div className="col-md-4 mb-3">
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                    Confirm password
                  </label>
                  <input
                    type="password"
                    className="form-control rounded-pill"
                    placeholder="********"
                    value={confirmPassword}
                    onFocus={() => setShowConfirmStatus(true)}
                    onBlur={() => {
                      if (!confirmPassword) setShowConfirmStatus(false);
                    }}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    style={fieldStyle}
                  />

                  {showConfirmStatus &&
                    confirmPassword &&
                    (newPassword === confirmPassword ? (
                      <div className="d-flex align-items-center gap-2 mt-2">
                        <CheckCircleFill size={13} color={COLORS.navy} />
                        <span style={{ fontSize: "12.5px", color: t.text }}>Passwords match</span>
                      </div>
                    ) : (
                      <div className="d-flex align-items-center gap-2 mt-2">
                        <XCircleFill size={13} color={t.textFaint} />
                        <span style={{ fontSize: "12.5px", color: t.textFaint }}>Passwords do not match</span>
                      </div>
                    ))}
                </div>
              </div>

              <div className="d-flex justify-content-end mt-2">
                <button
                  className="btn rounded-pill fw-bold px-4 border-0 d-flex align-items-center gap-2"
                  style={primaryBtn}
                  onClick={() => {
                    if (!passwordValidation.isValid) {
                      alert("Please satisfy all password requirements.");
                      return;
                    }

                    if (newPassword !== confirmPassword) {
                      alert("Passwords do not match.");
                      return;
                    }

                    // Call your change password API here
                    alert("Password is valid.");
                  }}
                >
                  <ShieldLockFill size={15} />
                  Change password
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminProfile;