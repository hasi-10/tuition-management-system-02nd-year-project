import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import StudentSidebar from "../components/StudentSlidebar";
import GradeFilterSelect from "../components/GradeFilterSelect";

import { Bell, PersonBadge, Sliders, Camera } from "react-bootstrap-icons";

import profile from "../assets/profile.png";
import StudentProfileDropdown from "../components/StudentProfileDropdown";
import { studentPhotoUrl } from "../utils/fileUrls";

// Brand palette — only these four colors are used anywhere in this file.
// Everything else (tints, muted text, dark-mode surfaces) is derived from
// these via opacity, never a new hue. Dark mode uses navy as the page
// background instead of black/gray.
// The notification preferences, grouped for the UI. `key` matches the field
// name in StudentProfile.notificationPreferences exactly, so the payload is
// built straight from these — one place to add a preference, not three.
// Every switch here controls a real notification event in the backend — see
// backend/utils/notificationPreferences.js, where each key is enforced at the
// point the notification is created. Nothing is listed that the system cannot
// actually honour.
const NOTIFICATION_GROUPS = [
  {
    title: "General",
    items: [
      { key: "emailNotifications", label: "Email notifications", desc: "Receive important notifications through email. Turning this off keeps them in your notification bell." },
    ],
  },
  {
    title: "Academic",
    items: [
      { key: "studyMaterialNotifications", label: "Study material notifications", desc: "Get notified when teachers upload new study materials." },
    ],
  },
  {
    title: "Classes",
    items: [
      { key: "classReminders", label: "Class reminders", desc: "Receive reminders about upcoming classes." },
    ],
  },
  {
    title: "Orders",
    items: [
      { key: "materialDeliveryNotifications", label: "Material delivery notifications", desc: "Get updates about printed-material orders: Approved → In Transit → Delivered." },
    ],
  },
  {
    title: "System",
    items: [
      { key: "systemAnnouncements", label: "System announcements", desc: "Class cancellations, reschedules and extra classes." },
    ],
  },
];

// Everything on by default — matches the schema defaults, so the UI and the
// database agree for a student who has never opened this page.
const DEFAULT_PREFS = Object.fromEntries(
  NOTIFICATION_GROUPS.flatMap((g) => g.items.map((i) => [i.key, true]))
);

const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function Settings() {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsMessage, setPrefsMessage] = useState(null);

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    grade: "",
    // Used as the delivery address on printed-material orders.
    address: "",
    profileImage: "",
  });
  const [selectedImage, setSelectedImage] = useState(null);
  const [activeTab, setActiveTab] = useState("account");
  const [darkMode, setDarkMode] = useState(
    localStorage.getItem("theme") === "dark"
  );

  useEffect(() => {
    const email = localStorage.getItem("email");
    if (email) {
      loadProfile();
    }
  }, []);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSave = async () => {
    console.log(formData);
    try {
      const res = await API.post("/profile", formData);
      // Keep the top bar's cached display name in step with what was just
      // saved, so the new name shows immediately on every page instead of
      // only after the next profile fetch.
      if (formData.fullName) localStorage.setItem("studentFullName", formData.fullName);
      if (formData.profileImage) localStorage.setItem("studentProfileImage", formData.profileImage);
      alert("Saved successfully");
      console.log(res.data);
    } catch (error) {
      console.log("ERROR:", error);
      if (error.response) {
        console.log(error.response.data);
      }
      alert("Failed to save profile");
    }
  };

  const handleImageUpload = async () => {
    try {
      const data = new FormData();
      data.append("profileImage", selectedImage);
      const res = await API.post("/profile/upload", data);
      const image = res.data.image;

      const next = { ...formData, profileImage: image };
      setFormData(next);
      if (image) localStorage.setItem("studentProfileImage", image);

      // Persist it straight away. Uploading only stored the FILE and updated
      // this form's local state — the profile document was not touched until
      // the user separately pressed Save, so a photo uploaded on its own was
      // lost on reload and never appeared in the top bar.
      if (image && next.email) {
        await API.post("/profile", next);
      }

      alert("Photo uploaded successfully!");
    } catch (error) {
      console.log(error);
      alert("Upload failed");
    }
  };

  const loadProfile = async () => {
    try {
      const email = localStorage.getItem("email");
      const res = await API.get(`/profile/${email}`);
      setFormData(res.data.data);

      // Saved preferences come back on the profile itself, so this is what
      // makes them survive a refresh and a fresh login. Anything the stored
      // document doesn't carry falls back to the DEFAULT_PREFS (all on),
      // which is how profiles created before this feature behave.
      const saved = res.data.data?.notificationPreferences;
      if (saved) setPrefs({ ...DEFAULT_PREFS, ...saved });
    } catch (error) {
      console.log(error);
    }
  };

  const handleSavePreferences = async () => {
    setSavingPrefs(true);
    setPrefsMessage(null);
    try {
      const email = localStorage.getItem("email");
      const res = await API.put("/profile/notifications", { email, preferences: prefs });
      // Re-seed from the server's response so the switches reflect what was
      // actually stored, not just what was clicked.
      if (res.data?.data) setPrefs({ ...DEFAULT_PREFS, ...res.data.data });
      setPrefsMessage({ ok: true, text: "Notification settings saved successfully." });
    } catch (error) {
      console.log(error);
      setPrefsMessage({
        ok: false,
        text:
          error.response?.data?.message ||
          "Could not save your notification settings. Please try again.",
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleThemeChange = () => {
    const newTheme = !darkMode;
    setDarkMode(newTheme);
    localStorage.setItem("theme", newTheme ? "dark" : "light");
    // Every student page reads the theme from localStorage once on mount,
    // so already-mounted components (this page's own sidebar and top bar
    // included) keep the old palette until they remount. Reloading applies
    // the change everywhere at once — the same approach the sidebar toggle
    // used before it was removed, so there is still only one theme system.
    window.location.reload();
  };

  const navigate = useNavigate();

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

  const tabs = [
    { id: "account", label: "Account", icon: PersonBadge },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "preferences", label: "Preferences", icon: Sliders },
  ];

  const primaryBtn = {
    background: COLORS.primary,
    color: COLORS.white,
    border: "none",
    boxShadow: "0 6px 16px rgba(255,146,4,0.30)",
  };

  const ghostBtn = {
    background: t.surfaceSoft,
    color: t.text,
    border: `1px solid ${t.border}`,
  };

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <StudentSidebar />

      <div
        className="flex-grow-1"
        style={{
          background: t.page,
          minHeight: "100vh",
          overflowY: "auto",
          height: "100vh",
        }}
      >
        {/* Top Navbar */}
        <div
          className="px-5 py-3 d-flex justify-content-between align-items-center"
          style={{
            background: t.surface,
            borderBottom: `1px solid ${t.border}`,
          }}
        >
          <div>
            <h2 className="fw-bold mb-0" style={{ color: t.text }}>
              Settings
            </h2>
            <small style={{ color: t.textMuted }}>
              Manage your account settings
            </small>
          </div>

          <div className="d-flex align-items-center">
            <Bell size={22} className="me-4" color={t.textMuted} />
            <StudentProfileDropdown
              fullName={formData.fullName}
              person={formData}
            />
          </div>
        </div>

        {/* Main Content */}
        <div className="container-fluid px-4 py-4">
          {/* Tabs */}
          <div
            className="rounded-4 mb-4 p-3"
            style={{
              background: t.surface,
              border: `1px solid ${t.border}`,
            }}
          >
            <div className="d-flex gap-2 flex-wrap">
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    className="btn rounded-pill fw-bold d-flex align-items-center gap-2 border-0"
                    style={{
                      fontSize: "14px",
                      padding: "9px 20px",
                      ...(active ? primaryBtn : ghostBtn),
                    }}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    <tab.icon size={14} />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notifications Tab */}
          {activeTab === "notifications" && (
            <div
              className="rounded-4 p-4"
              style={{ background: t.surface, border: `1px solid ${t.border}` }}
            >
              <h5 className="fw-bold mb-4" style={{ color: t.text }}>
                Notification settings
              </h5>

              {NOTIFICATION_GROUPS.map((group) => (
                <div key={group.title} className="mb-4">
                  <div
                    className="fw-bold mb-2"
                    style={{
                      fontSize: 11.5,
                      letterSpacing: ".08em",
                      textTransform: "uppercase",
                      color: COLORS.primary,
                    }}
                  >
                    {group.title}
                  </div>

                  {group.items.map((item, i) => (
                    <div
                      key={item.key}
                      className="d-flex align-items-start justify-content-between gap-3 py-3"
                      style={{
                        borderBottom:
                          i < group.items.length - 1 ? `1px solid ${t.border}` : "none",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14, color: t.text, fontWeight: 600 }}>
                          {item.label}
                        </div>
                        <div style={{ fontSize: 12.5, color: t.textMuted, marginTop: 2 }}>
                          {item.desc}
                        </div>
                      </div>
                      <div className="form-check form-switch mb-0 flex-shrink-0">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          role="switch"
                          checked={!!prefs[item.key]}
                          onChange={(e) =>
                            setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))
                          }
                          style={{ cursor: "pointer" }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ))}

              {prefsMessage && (
                <div
                  className="rounded-3 px-3 py-2 mb-3"
                  style={{
                    background: prefsMessage.ok ? "rgba(16,185,129,.12)" : "rgba(239,68,68,.12)",
                    color: prefsMessage.ok ? "#10b981" : "#ef4444",
                    fontSize: 12.5,
                    fontWeight: 600,
                  }}
                >
                  {prefsMessage.text}
                </div>
              )}

              <button
                className="btn rounded-pill fw-bold border-0 mt-2"
                style={{ ...primaryBtn, fontSize: "14px", padding: "10px 28px" }}
                disabled={savingPrefs}
                onClick={handleSavePreferences}
              >
                {savingPrefs ? "Saving…" : "Save notification settings"}
              </button>
            </div>
          )}

          {/* Preferences Tab */}
          {activeTab === "preferences" && (
            <div
              className="rounded-4 p-4"
              style={{ background: t.surface, border: `1px solid ${t.border}` }}
            >
              <h5 className="fw-bold mb-4" style={{ color: t.text }}>
                Preferences
              </h5>

              <div className="mb-4" style={{ maxWidth: "320px" }}>
                <label
                  className="fw-bold mb-2 d-block"
                  style={{ fontSize: "13px", color: t.text }}
                >
                  Language
                </label>
                <select
                  className="form-select rounded-pill"
                  style={{
                    background: t.surfaceSoft,
                    color: t.text,
                    border: `1px solid ${t.border}`,
                  }}
                >
                  <option>English</option>
                  <option>Sinhala</option>
                </select>
              </div>

              <div
                className="d-flex align-items-center justify-content-between rounded-4 p-3 mb-4"
                style={{ background: t.surfaceSoft, maxWidth: "320px" }}
              >
                <div>
                  <div className="fw-bold" style={{ fontSize: "14px", color: t.text }}>
                    Dark mode
                  </div>
                  <div style={{ fontSize: "12px", color: t.textMuted }}>
                    Switch to a darker theme
                  </div>
                </div>
                <div className="form-check form-switch mb-0">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="darkMode"
                    checked={darkMode}
                    onChange={handleThemeChange}
                    style={{ cursor: "pointer" }}
                  />
                </div>
              </div>

              <button
                className="btn rounded-pill fw-bold border-0"
                style={{ ...primaryBtn, fontSize: "14px", padding: "10px 28px" }}
              >
                Save preferences
              </button>
            </div>
          )}

          {/* Account Tab */}
          {activeTab === "account" && (
            <div className="row g-4">
              {/* Profile Card */}
              <div className="col-12 col-lg-4">
                <div
                  className="rounded-4 text-center p-4 h-100"
                  style={{ background: t.surface, border: `1px solid ${t.border}` }}
                >
                  <div className="position-relative d-inline-block mb-3">
                    <img
                      src={studentPhotoUrl(formData) || profile}
                      alt="profile"
                      className="rounded-circle"
                      style={{
                        width: "110px",
                        height: "110px",
                        objectFit: "cover",
                        border: `3px solid ${t.border}`,
                      }}
                    />
                    <div
                      className="rounded-circle d-flex align-items-center justify-content-center position-absolute"
                      style={{
                        width: "32px",
                        height: "32px",
                        background: COLORS.navy,
                        bottom: 0,
                        right: 0,
                        border: `2px solid ${t.surface}`,
                      }}
                    >
                      <Camera size={14} color={COLORS.white} />
                    </div>
                  </div>

                  <h5 className="fw-bold mb-0" style={{ color: t.text }}>
                    {formData.fullName}
                  </h5>
                  <div
                    className="d-inline-block rounded-pill px-3 py-1 mt-2 mb-4"
                    style={{
                      background: t.surfaceSoft,
                      color: t.textMuted,
                      fontSize: "12px",
                      fontWeight: 700,
                    }}
                  >
                    Student
                  </div>

                  <input
                    type="file"
                    className="form-control form-control-sm mb-3"
                    accept="image/*"
                    onChange={(e) => setSelectedImage(e.target.files[0])}
                    style={{
                      background: t.surfaceSoft,
                      color: t.text,
                      border: `1px solid ${t.border}`,
                      borderRadius: "10px",
                    }}
                  />
                  <button
                    className="btn w-100 fw-bold rounded-pill"
                    style={{ ...ghostBtn, fontSize: "13px", padding: "9px" }}
                    onClick={handleImageUpload}
                  >
                    Upload photo
                  </button>
                </div>
              </div>

              {/* Personal Information */}
              <div className="col-12 col-lg-8">
                <div
                  className="rounded-4 p-4 h-100"
                  style={{ background: t.surface, border: `1px solid ${t.border}` }}
                >
                  <h5 className="fw-bold mb-4" style={{ color: t.text }}>
                    Personal information
                  </h5>
                  <div className="row">
                    <div className="col-md-6 mb-4">
                      <label
                        className="fw-bold mb-2 d-block"
                        style={{ fontSize: "13px", color: t.text }}
                      >
                        Full name
                      </label>
                      <input
                        type="text"
                        name="fullName"
                        value={formData.fullName}
                        onChange={handleChange}
                        className="form-control rounded-pill"
                        style={{
                          background: t.surfaceSoft,
                          color: t.text,
                          border: `1px solid ${t.border}`,
                        }}
                      />
                    </div>
                    <div className="col-md-6 mb-4">
                      <label
                        className="fw-bold mb-2 d-block"
                        style={{ fontSize: "13px", color: t.text }}
                      >
                        Email address
                      </label>
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        className="form-control rounded-pill"
                        style={{
                          background: t.surfaceSoft,
                          color: t.text,
                          border: `1px solid ${t.border}`,
                        }}
                      />
                    </div>
                    <div className="col-md-6 mb-4">
                      <label
                        className="fw-bold mb-2 d-block"
                        style={{ fontSize: "13px", color: t.text }}
                      >
                        Phone number
                      </label>
                      <input
                        type="text"
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        className="form-control rounded-pill"
                        style={{
                          background: t.surfaceSoft,
                          color: t.text,
                          border: `1px solid ${t.border}`,
                        }}
                      />
                    </div>

                    {/* Delivery address — copied onto a printed-material order
                        when one is placed, and shown to the admin on Delivery
                        Tracking. Without it that column is empty. */}
                    <div className="col-12 mb-4">
                      <label
                        className="fw-bold mb-2 d-block"
                        style={{ fontSize: "13px", color: t.text }}
                      >
                        Delivery address
                      </label>
                      <textarea
                        name="address"
                        rows={2}
                        value={formData.address}
                        onChange={handleChange}
                        placeholder="Where printed materials should be delivered"
                        className="form-control rounded-4"
                        style={{
                          background: t.surfaceSoft,
                          color: t.text,
                          border: `1px solid ${t.border}`,
                          resize: "vertical",
                        }}
                      />
                    </div>
                    <div className="col-md-6 mb-4">
                      <label
                        className="fw-bold mb-2 d-block"
                        style={{ fontSize: "13px", color: t.text }}
                      >
                        Grade
                      </label>
                      <GradeFilterSelect
                        value={formData.grade}
                        onChange={(grade) => setFormData({ ...formData, grade })}
                        format="number"
                        showClassType={false}
                        className="form-select rounded-pill"
                        style={{
                          background: t.surfaceSoft,
                          color: t.text,
                          border: `1px solid ${t.border}`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="d-flex gap-2 mt-3">
                    <button
                      className="btn fw-bold rounded-pill border-0"
                      style={{ ...primaryBtn, fontSize: "14px", padding: "10px 26px" }}
                      onClick={handleSave}
                    >
                      Save changes
                    </button>
                    <button
                      className="btn fw-bold rounded-pill"
                      style={{ ...ghostBtn, fontSize: "14px", padding: "10px 26px" }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>

              {/* Change Password
              <div className="col-12 mb-4">
                <div
                  className="card border-0 shadow rounded-4"
                  style={{
                    background: darkMode ? "#1e1e1e" : "#ffffff",
                    color: darkMode ? "#ffffff" : "#000000",
                  }}
                >
                  <div className="card-body p-4">
                    <h3 className="fw-bold mb-4">Change Password</h3>
                    <div className="row">
                      <div className="col-md-4 mb-3">
                        <label className="fw-bold mb-2">Current Password</label>
                        <input
                          type="password"
                          className="form-control rounded-pill"
                          placeholder="Enter current password"
                        />
                      </div>
                      <div className="col-md-4 mb-3">
                        <label className="fw-bold mb-2">New Password</label>
                        <input
                          type="password"
                          className="form-control rounded-pill"
                          placeholder="Enter new password"
                        />
                      </div>
                      <div className="col-md-4 mb-3">
                        <label className="fw-bold mb-2">Confirm Password</label>
                        <input
                          type="password"
                          className="form-control rounded-pill"
                          placeholder="Confirm new password"
                        />
                      </div>
                    </div>
                    <button className="btn btn-dark rounded-pill px-4">
                      Change Password
                    </button>
                  </div>
                </div>
              </div> */}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Settings;