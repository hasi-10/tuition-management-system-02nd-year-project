import React, { useState, useEffect } from "react";

import {
  EnvelopeFill,
  PaletteFill,
  BellFill,
  InfoCircleFill,
  SaveFill,
  CheckCircleFill,
} from "react-bootstrap-icons";

import API from "../../services/api";
import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single primary action ("Save changes") and
// the active nav-rail item's icon. Navy is the real second accent —
// active nav-rail background, toggle switches (via accent-color), and
// the "Online" server status badge. No bootstrap primary/warning/
// success/info, no black.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

const SECTIONS = [
  { key: "email", label: "Email settings", icon: EnvelopeFill },
  { key: "theme", label: "Theme", icon: PaletteFill },
  { key: "notifications", label: "Notifications", icon: BellFill },
  { key: "system", label: "System info", icon: InfoCircleFill },
];

function AdminSettings() {
  const [darkMode, setDarkMode] = useState(false);
  const [activeSection, setActiveSection] = useState("email");

  // Admin notification preferences, loaded from and saved to MongoDB.
  // Everything on by default — matches the schema default, so the UI and the
  // database agree for an admin who has never opened this page.
  const [prefs, setPrefs] = useState({ materialRequests: true });
  const [saving, setSaving] = useState(false);
  const [prefsMessage, setPrefsMessage] = useState(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadPreferences();
  }, []);

  // The admin is identified from the JWT on the server, so nothing is passed
  // here — and a fresh token after logging back in resolves to the same admin
  // document, which is why saved values survive a new session.
  const loadPreferences = async () => {
    try {
      const res = await API.get("/admin/settings/notifications");
      if (res.data?.data) setPrefs(res.data.data);
    } catch (error) {
      // Leave the defaults showing rather than blanking the page.
      console.error("Error loading admin notification settings:", error);
    }
  };

  const handleToggle = (key) => (e) => {
    setPrefs((prev) => ({ ...prev, [key]: e.target.checked }));
    setPrefsMessage(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setPrefsMessage(null);
    try {
      const res = await API.put("/admin/settings/notifications", { preferences: prefs });
      // Show what the server actually stored, not what was sent.
      if (res.data?.data) setPrefs(res.data.data);
      setPrefsMessage({ type: "success", text: "Settings saved successfully." });
    } catch (error) {
      console.error("Error saving admin notification settings:", error);
      setPrefsMessage({
        type: "error",
        text: error.response?.data?.message || "Failed to save settings. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  // Restores the documented defaults on the server, then reflects them here.
  // Theme is a separate, local-only preference and is deliberately untouched.
  const handleReset = async () => {
    setSaving(true);
    setPrefsMessage(null);
    try {
      const res = await API.post("/admin/settings/notifications/reset");
      if (res.data?.data) setPrefs(res.data.data);
      setPrefsMessage({ type: "success", text: "Settings reset to defaults." });
    } catch (error) {
      console.error("Error resetting admin notification settings:", error);
      setPrefsMessage({
        type: "error",
        text: error.response?.data?.message || "Failed to reset settings. Please try again.",
      });
    } finally {
      setSaving(false);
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

  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const primaryBtn = { background: COLORS.primary, color: COLORS.white, border: "none", boxShadow: "0 6px 16px rgba(255,146,4,0.30)" };

  // Fully controlled — `checked` always comes from state, which comes from the
  // database. The old `defaultChecked` prop is gone: it made every switch
  // uncontrolled, so nothing it displayed reflected any stored value.
  const ToggleRow = ({ label, desc, checked, onChange, isLast }) => (
    <div
      className="d-flex align-items-center justify-content-between py-3 gap-3"
      style={{ borderBottom: isLast ? "none" : `1px solid ${t.border}` }}
    >
      <div>
        <div style={{ fontSize: "13.5px", color: t.text }}>{label}</div>
        {desc && <div style={{ fontSize: "11.5px", color: t.textMuted }}>{desc}</div>}
      </div>
      <div className="form-check form-switch mb-0 flex-shrink-0">
        <input
          className="form-check-input"
          type="checkbox"
          checked={checked}
          onChange={onChange}
          style={{ width: "40px", height: "22px", cursor: "pointer", accentColor: COLORS.navy }}
        />
      </div>
    </div>
  );

  const InfoRow = ({ label, value, isLast }) => (
    <div
      className="d-flex align-items-center justify-content-between py-3"
      style={{ borderBottom: isLast ? "none" : `1px solid ${t.border}` }}
    >
      <span style={{ fontSize: "12.5px", color: t.textMuted }}>{label}</span>
      <span className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
        {value}
      </span>
    </div>
  );

  // Every switch here controls a real admin notification event — see
  // backend/utils/notificationPreferences.js, where the key is enforced at the
  // point the notification is created.
  //
  // The payment / quiz / study material / attendance / reports / assessment /
  // delivery-tracking / request-management switches that used to be listed
  // here were removed: none of them has a notification event addressed to an
  // admin anywhere in the backend, and the whole page saved to nothing at all
  // (Save was an alert(), Reset was a page reload). Rather than fabricate
  // events to make them look functional, they stay out until the matching
  // notifications actually exist.
  const notificationToggles = [
    {
      key: "materialRequests",
      label: "Material request notifications",
      desc: "Get notified when a student requests a printed copy of a study material.",
    },
  ];

  // The three email switches were removed for the same reason: the backend
  // sends no email to an admin at all. The only sendMail calls are three
  // student class emails and the password reset.
  const emailToggles = [];

  const systemInfoLeft = [
    { label: "System name", value: "O'guru Online Institute" },
    { label: "Version", value: "1.0.0" },
    { label: "Database", value: "MongoDB Atlas" },
    { label: "Frontend", value: "React.js" },
  ];

  const systemInfoRight = [
    { label: "Backend", value: "Node.js / Express.js" },
    { label: "Last backup", value: "Today - 09:30 AM" },
    { label: "Administrator", value: "System Admin" },
  ];

  const activeMeta = SECTIONS.find((s) => s.key === activeSection);

  return (
    <div className="container-fluid p-0" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <div className="row g-0">
        <AdminSidebar />

        <div className="col" style={{ background: t.page, minHeight: "100vh" }}>
          <AdminTopNavbar title="Settings" subtitle="Manage your system preferences" />

          <div className="container-fluid p-4">
            <div className="row g-4">
              {/* ================= LEFT: SETTINGS NAV RAIL ================= */}
              <div className="col-lg-3">
                <div className="rounded-4 p-3" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <div
                    className="fw-bold px-2 pb-2 mb-1"
                    style={{ fontSize: "11px", color: t.textFaint, textTransform: "uppercase", letterSpacing: "0.5px" }}
                  >
                    Settings
                  </div>

                  {SECTIONS.map((section) => {
                    const active = activeSection === section.key;
                    return (
                      <button
                        key={section.key}
                        className="btn w-100 d-flex align-items-center gap-2 text-start border-0 rounded-3 mb-1"
                        style={{
                          padding: "10px 12px",
                          background: active ? COLORS.navy : "transparent",
                          color: active ? COLORS.white : t.text,
                          fontWeight: active ? 700 : 600,
                          fontSize: "12.5px",
                        }}
                        onClick={() => setActiveSection(section.key)}
                      >
                        <section.icon size={15} color={active ? COLORS.primary : t.textMuted} />
                        {section.label}
                      </button>
                    );
                  })}

                  <div className="d-flex align-items-center gap-2 px-2 pt-3 mt-2" style={{ borderTop: `1px solid ${t.border}` }}>
                    <span className="rounded-circle" style={{ width: "8px", height: "8px", background: COLORS.navy, display: "inline-block" }} />
                    <span style={{ fontSize: "11px", color: t.textMuted }}>Server online</span>
                  </div>
                </div>
              </div>

              {/* ================= RIGHT: ACTIVE SECTION CONTENT ================= */}
              <div className="col-lg-9">
                <div className="rounded-4 p-4 mb-3" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                    {activeMeta.label}
                  </h6>
                  <small style={{ color: t.textMuted, fontSize: "12px" }} className="d-block mb-4">
                    {activeSection === "email" && "Choose which emails you want to receive"}
                    {activeSection === "theme" && "Customize how the admin panel looks"}
                    {activeSection === "notifications" && "Control which in-app alerts you get"}
                    {activeSection === "system" && "Details about the current system build"}
                  </small>

                  {activeSection === "email" &&
                    (emailToggles.length === 0 ? (
                      <div style={{ fontSize: "12.5px", color: t.textMuted }}>
                        No admin email notifications are available yet — the system does not
                        currently send any email to administrators. Settings will appear here
                        once it does.
                      </div>
                    ) : (
                      emailToggles.map((row, i) => (
                        <ToggleRow
                          key={row.key}
                          label={row.label}
                          desc={row.desc}
                          checked={!!prefs[row.key]}
                          onChange={handleToggle(row.key)}
                          isLast={i === emailToggles.length - 1}
                        />
                      ))
                    ))}

                  {activeSection === "theme" && (
                    <ToggleRow
                      label="Dark mode"
                      checked={darkMode}
                      onChange={(e) => {
                        const enabled = e.target.checked;
                        setDarkMode(enabled);
                        localStorage.setItem("theme", enabled ? "dark" : "light");
                      }}
                      isLast
                    />
                  )}

                  {activeSection === "notifications" &&
                    notificationToggles.map((row, i) => (
                      <ToggleRow
                        key={row.key}
                        label={row.label}
                        desc={row.desc}
                        checked={!!prefs[row.key]}
                        onChange={handleToggle(row.key)}
                        isLast={i === notificationToggles.length - 1}
                      />
                    ))}

                  {activeSection === "system" && (
                    <div className="row">
                      <div className="col-md-6">
                        {systemInfoLeft.map((row, i) => (
                          <InfoRow key={row.label} label={row.label} value={row.value} isLast={i === systemInfoLeft.length - 1} />
                        ))}
                      </div>
                      <div className="col-md-6">
                        {systemInfoRight.map((row) => (
                          <InfoRow key={row.label} label={row.label} value={row.value} isLast={false} />
                        ))}
                        <div className="d-flex align-items-center justify-content-between py-3">
                          <span style={{ fontSize: "12.5px", color: t.textMuted }}>Server status</span>
                          <span
                            className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1"
                            style={{ background: COLORS.navy, color: COLORS.white, fontSize: "11px" }}
                          >
                            <CheckCircleFill size={10} />
                            Online
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* ================= ACTION BAR ================= */}
                <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <div className="d-flex flex-wrap justify-content-end align-items-center gap-3">
                    {prefsMessage && (
                      <span
                        className="fw-semibold me-auto"
                        style={{
                          fontSize: "13px",
                          color: prefsMessage.type === "success" ? "#198754" : "#DC3545",
                        }}
                      >
                        {prefsMessage.text}
                      </span>
                    )}

                    <button
                      className="btn rounded-pill fw-bold px-4"
                      style={ghostBtn}
                      onClick={handleReset}
                      disabled={saving}
                    >
                      Reset settings
                    </button>

                    <button
                      className="btn rounded-pill fw-bold px-4 border-0 d-flex align-items-center gap-2"
                      style={primaryBtn}
                      onClick={handleSave}
                      disabled={saving}
                    >
                      {saving ? (
                        <>
                          <span className="spinner-border spinner-border-sm" role="status" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <SaveFill size={14} />
                          Save changes
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminSettings;