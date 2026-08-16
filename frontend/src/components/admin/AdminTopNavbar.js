import React, { useState, useEffect } from "react";
import NotificationBell from "../NotificationBell";
import API from "../../services/api";
import AdminProfileDropdown from "./AdminProfileDropdown";

// Brand palette — only these four colors are used anywhere in this file.
// Navy is the icon/accent color (bell + unread dot). No black, no gray.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function AdminTopNavbar({ title, subtitle }) {
  const [admin, setAdmin] = useState({
    fullName: "",
    profileImage: "",
  });

  const [darkMode, setDarkMode] = useState(false);

  // ---- notifications ----
  // Teacher/admin notifications are addressed with `recipientId` (students
  // use `studentId`) — same collection, same endpoints, no second system.
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadNotifications = async () => {
    try {
      const userId = localStorage.getItem("userId");
      if (!userId) return;
      const res = await API.get(`/notifications/recipient/${userId}`);
      setNotifications(res.data.data || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch (err) {
      console.log(err);
    }
  };

  // Patches the single record locally instead of re-fetching, so the clicked
  // row is not yanked out from under its slide-out animation.
  const handleNotificationClick = async (n) => {
    if (n.isRead) return;
    try {
      await API.put(`/notifications/${n._id}/read`);
      setNotifications((prev) => prev.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.log(err);
    }
  };

  // Persists the dismissal after the animation. Reuses the existing
  // PUT /notifications/:id/dismiss — it already resolves recipientId owners,
  // so no admin-specific endpoint was needed.
  const handleDismiss = async (n) => {
    try {
      await API.put(`/notifications/${n._id}/dismiss`);
      setNotifications((prev) => prev.filter((x) => x._id !== n._id));
      return true;
    } catch (err) {
      console.log(err);
      return false;
    }
  };

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const email = localStorage.getItem("email");
      const res = await API.get(`/auth/profile/${email}`);
      setAdmin(res.data.data);
    } catch (error) {
      console.log(error);
    }
  };

  // ---- theme tokens (derived only from navy / orange / white / bg) ----
  const t = {
    surface: darkMode ? COLORS.navy : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.08)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
  };

  return (
    <div
      className="px-5 py-3 d-flex justify-content-between align-items-center"
      style={{ background: t.surface, borderBottom: `1px solid ${t.border}` }}
    >
      <div>
        <h4 className="fw-bold mb-0" style={{ color: t.text }}>
          {title}
        </h4>
        <small style={{ color: t.textMuted }}>{subtitle}</small>
      </div>

      <div className="d-flex align-items-center gap-4">
        <NotificationBell
          darkMode={darkMode}
          items={notifications}
          unreadCount={unreadCount}
          onOpenItem={handleNotificationClick}
          onDismiss={handleDismiss}
        />

        <AdminProfileDropdown
          fullName={admin.fullName || "Administrator"}
          profileImage={admin.profileImage}
        />
      </div>
    </div>
  );
}

export default AdminTopNavbar;