import React, { useState, useEffect } from "react";
import { Bell, Save, Envelope, Clock, CalendarX, Printer } from "react-bootstrap-icons";

import API from "../../services/api";
import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the two "Save" buttons. Navy is the second
// accent used for every icon (no more rainbow indigo/sky/emerald/amber/
// violet/pink), and dark mode swaps in navy as the base instead of
// black/gray. No blue gradients.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function TeacherSettings() {
  const [darkMode, setDarkMode] = useState(false);
  const [loading, setLoading] = useState(false);

  // Notification preferences. Everything on by default — matches the schema
  // defaults, so the UI and the database agree for a teacher who has never
  // opened this page. Replaced by the saved values as soon as they load.
  const [notifications, setNotifications] = useState({
    emailNotifications: true,
    classReminders: true,
    classChanges: true,
    materialRequests: true,
  });
  const [prefsMessage, setPrefsMessage] = useState(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadPreferences();
  }, []);

  // The teacher is identified from the JWT on the server, so there is
  // nothing to pass here — and a fresh token after logging back in resolves
  // to the same teacher document, which is why saved values survive a new
  // session.
  const loadPreferences = async () => {
    try {
      const res = await API.get("/teachers/notifications");
      if (res.data?.data) setNotifications(res.data.data);
    } catch (error) {
      // Leave the defaults showing rather than blanking the page.
      console.error("Error loading preferences:", error);
    }
  };

  const handleNotificationChange = (e) => {
    setNotifications({
      ...notifications,
      [e.target.name]: e.target.checked,
    });
    setPrefsMessage(null);
  };

  const handleSavePreferences = async () => {
    setLoading(true);
    setPrefsMessage(null);
    try {
      const res = await API.put("/teachers/notifications", { preferences: notifications });
      // Show what the server actually stored, not what was sent.
      if (res.data?.data) setNotifications(res.data.data);
      setPrefsMessage({ type: "success", text: "Notification preferences saved successfully." });
    } catch (error) {
      console.error("Error saving preferences:", error);
      setPrefsMessage({
        type: "error",
        text: error.response?.data?.message || "Failed to save preferences. Please try again.",
      });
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

  const primaryBtn = {
    background: COLORS.primary,
    color: COLORS.white,
    border: "none",
    boxShadow: "0 6px 16px rgba(255,146,4,0.30)",
  };

  // Every switch here controls a real teacher notification event — see
  // backend/utils/notificationPreferences.js, where each key is enforced at
  // the point the notification is created.
  //
  // The new enrollment / quiz submission / payment / attendance / result /
  // system update switches that used to be listed here were removed: none of
  // them has a notification event anywhere in the backend, and the whole card
  // saved to nothing at all (a setTimeout and an alert). Rather than fabricate
  // events to make them look functional, they stay out until the matching
  // notifications actually exist.
  const notificationRows = [
    {
      key: "emailNotifications",
      icon: Envelope,
      title: "Email notifications",
      desc: "Receive class updates by email as well. Turning this off keeps them in your notification bell.",
    },
    {
      key: "classReminders",
      icon: Clock,
      title: "Class reminders",
      desc: "Get reminded shortly before each of your scheduled classes starts.",
    },
    {
      key: "classChanges",
      icon: CalendarX,
      title: "Class changes",
      desc: "Get notified when one of your classes is cancelled or rescheduled, or an extra class is added.",
    },
    {
      key: "materialRequests",
      icon: Printer,
      title: "Material requests",
      desc: "Get notified when a student requests a printed copy of your study material.",
    },
  ];

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <TeacherSidebar />

      <div
        className="flex-grow-1"
        style={{ background: t.page, minHeight: "100vh", overflowY: "auto", height: "100vh" }}
      >
        <TeacherTopNavbar
          title="Teacher settings"
        />

        {/* Main Content */}
        <div className="container-fluid px-4 py-4">
          {/* Notification Preferences Card */}
          <div
            className="rounded-4 p-4"
            style={{ background: t.surface, border: `1px solid ${t.border}` }}
          >
            <div className="d-flex align-items-center gap-2 mb-4">
              <div
                className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                style={{ width: "36px", height: "36px", background: t.surfaceSoft }}
              >
                <Bell size={16} color={COLORS.navy} />
              </div>
              <div>
                <h6 className="fw-bold mb-0" style={{ color: t.text }}>
                  Notification preferences
                </h6>
                <small style={{ color: t.textMuted, fontSize: "12px" }}>
                  Choose how and when you want to be notified
                </small>
              </div>
            </div>

            <div className="row g-3">
              {notificationRows.map((row) => (
                <div className="col-md-6" key={row.key}>
                  <div
                    className="p-3 rounded-4 d-flex justify-content-between align-items-center h-100"
                    style={{ background: t.surfaceSoft }}
                  >
                    <div className="d-flex align-items-start gap-3">
                      <div
                        className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                        style={{ width: "32px", height: "32px", background: t.surface }}
                      >
                        <row.icon size={14} color={COLORS.navy} />
                      </div>
                      <div>
                        <div className="fw-bold" style={{ fontSize: "13.5px", color: t.text }}>
                          {row.title}
                        </div>
                        <div style={{ fontSize: "11.5px", color: t.textMuted }}>{row.desc}</div>
                      </div>
                    </div>
                    <div className="form-check form-switch mb-0 flex-shrink-0">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={row.key}
                        name={row.key}
                        checked={notifications[row.key]}
                        onChange={handleNotificationChange}
                        style={{ width: "42px", height: "22px", cursor: "pointer" }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 d-flex align-items-center gap-3 flex-wrap">
              <button
                className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                style={{ ...primaryBtn, fontSize: "14px", padding: "10px 28px" }}
                onClick={handleSavePreferences}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <span className="spinner-border spinner-border-sm" role="status" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    Save preferences
                  </>
                )}
              </button>

              {prefsMessage && (
                <span
                  className="fw-semibold"
                  style={{
                    fontSize: "13px",
                    color: prefsMessage.type === "success" ? "#198754" : "#DC3545",
                  }}
                >
                  {prefsMessage.text}
                </span>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="text-center mt-4">
            <small style={{ color: t.textFaint }}>
              © 2025 O'odc — Online Tuition Class Management System. All rights reserved.
            </small>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TeacherSettings;