import React, { useState, useEffect } from "react";
import {
  Bell,
  Save,
  Envelope,
  Clock,
  People,
  FileCheck,
  Cash,
  CloudUpload,
} from "react-bootstrap-icons";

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

  // Notification preferences
  const [notifications, setNotifications] = useState({
    emailNotifications: true,
    classReminders: true,
    newStudentEnrollments: true,
    quizSubmissions: false,
    paymentNotifications: true,
    systemUpdates: false,
  });

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  const handleNotificationChange = (e) => {
    setNotifications({
      ...notifications,
      [e.target.name]: e.target.checked,
    });
  };

  const handleSavePreferences = async () => {
    setLoading(true);
    try {
      // Replace with your actual API endpoint
      // const res = await API.put("/teacher/notifications", notifications);
      await new Promise((resolve) => setTimeout(resolve, 1000));
      alert("Notification preferences saved successfully!");
    } catch (error) {
      console.error("Error saving preferences:", error);
      alert("Failed to save preferences. Please try again.");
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

  const notificationRows = [
    {
      key: "emailNotifications",
      icon: Envelope,
      title: "Email notifications",
      desc: "Receive email notifications for important updates and alerts.",
    },
    {
      key: "classReminders",
      icon: Clock,
      title: "Class reminders",
      desc: "Get reminded before your scheduled classes.",
    },
    {
      key: "newStudentEnrollments",
      icon: People,
      title: "New student enrollments",
      desc: "Get notified when new students enroll in your classes.",
    },
    {
      key: "quizSubmissions",
      icon: FileCheck,
      title: "Quiz submissions",
      desc: "Get notified when students submit quizzes.",
    },
    {
      key: "paymentNotifications",
      icon: Cash,
      title: "Payment notifications",
      desc: "Receive notifications about payments and transactions.",
    },
    {
      key: "systemUpdates",
      icon: CloudUpload,
      title: "System updates",
      desc: "Receive updates about new features and improvements.",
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
          subtitle="Manage your account information and notification preferences"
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

            <div className="mt-4">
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