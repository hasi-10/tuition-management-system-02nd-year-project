import React, { useState, useEffect } from "react";
import { Bell } from "react-bootstrap-icons";
import API from "../services/api";
import StudentProfileDropdown from "./StudentProfileDropdown";

// Cache keys for the logged-in student's display details. The name is
// fetched once and remembered, so navigating between pages renders it
// immediately instead of flashing the "Student" placeholder while a request
// is in flight. Cleared by the sidebar's logout (localStorage.clear()).
const NAME_KEY = "studentFullName";
const IMAGE_KEY = "studentProfileImage";

function StudentTopBar({ darkMode, student, title, subtitle }) {
  // ================= UI TOKENS =================
  const C = {
    navy: "#001845",
    orange: "#FF9204",
    orangeDeep: "#d97600",
    ink: "#141a2b",
    slate: "#5b6478",
    slateLight: "#8b94a8",
    line: "#eae7df",
    cream: "#FFFAFA",
  };

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showDropdown, setShowDropdown] = useState(false);

  // The logged-in student's own display details. Previously this component
  // rendered `student.fullName || "Student"` straight from a prop, and each
  // page passed its own copy — pages that never loaded a profile (most of
  // them) therefore always showed the "Student" placeholder. Resolving it
  // here instead means every page that renders this top bar gets the real
  // name, with no per-page change and no duplicated auth logic.
  const [profile, setProfile] = useState(() => ({
    fullName: student?.fullName || localStorage.getItem(NAME_KEY) || "",
    profileImage: student?.profileImage || localStorage.getItem(IMAGE_KEY) || "",
  }));

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  // A page that already loaded the profile wins (it is the freshest source —
  // e.g. straight after Settings saves). Otherwise fetch it once from the
  // existing profile endpoint, keyed by the logged-in email.
  useEffect(() => {
    if (student?.fullName) {
      localStorage.setItem(NAME_KEY, student.fullName);
      if (student.profileImage) localStorage.setItem(IMAGE_KEY, student.profileImage);
      setProfile({ fullName: student.fullName, profileImage: student.profileImage || "" });
      return;
    }

    const email = localStorage.getItem("email");
    if (!email) return;

    let cancelled = false;
    API.get(`/profile/${email}`, { skipPaymentRedirect: true })
      .then((res) => {
        if (cancelled) return;
        const data = res.data?.data || res.data || {};
        if (!data.fullName) return;
        localStorage.setItem(NAME_KEY, data.fullName);
        if (data.profileImage) localStorage.setItem(IMAGE_KEY, data.profileImage);
        setProfile({ fullName: data.fullName, profileImage: data.profileImage || "" });
      })
      .catch(() => {
        // A missing/failed profile just leaves the cached or placeholder
        // name in place — the top bar must never break a page.
      });

    return () => {
      cancelled = true;
    };
  }, [student?.fullName, student?.profileImage]);

  const loadNotifications = async () => {
    try {
      const studentId = localStorage.getItem("userId");
      if (!studentId) return;

      // Goes through the shared API instance so the JWT is attached — the
      // notification routes are authenticated now.
      const res = await API.get(`/notifications/${studentId}`, { skipPaymentRedirect: true });
      setNotifications(res.data.data || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch (err) {
      console.log(err);
    }
  };

  const handleNotificationClick = async (notification) => {
    if (notification.isRead) return;
    try {
      await API.put(`/notifications/${notification._id}/read`);
      loadNotifications();
    } catch (err) {
      console.log(err);
    }
  };

  const timeAgo = (dateStr) => {
    const diffMs = Date.now() - new Date(dateStr).getTime();
    const minutes = Math.floor(diffMs / 60000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
  };

  return (
    <div
      className="d-flex justify-content-between align-items-center og-topbar"
      style={{
        padding: "22px 0",
        borderBottom: darkMode
          ? "1px solid rgba(255,255,255,0.08)"
          : `1px solid ${C.line}`,
        position: "relative",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@600&display=swap');
        .og-topbar-bell:hover { transform: translateY(-1px); box-shadow: 0 6px 16px rgba(0,0,0,0.1) !important; }
        .og-notif-item:hover { background: ${darkMode ? "rgba(255,255,255,0.05)" : "rgba(0,24,69,0.03)"} !important; }
      `}</style>

      {/* Left Side */}
      <div>
        <div
          style={{
            fontFamily: "'IBM Plex Mono', monospace",
            fontSize: 11,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: C.orange,
            marginBottom: 6,
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span style={{ width: 16, height: 2, background: C.orange, display: "inline-block" }} />

        </div>

        <h1
          style={{
            fontFamily: "'Fraunces', serif",
            fontSize: 28,
            fontWeight: 600,
            letterSpacing: "-0.3px",
            color: darkMode ? "#ffffff" : C.ink,
            margin: 0,
          }}
        >
          {title}
        </h1>

        <p
          style={{
            fontFamily: "'Inter', sans-serif",
            color: darkMode ? "#a9b7d1" : C.slate,
            fontSize: 14,
            margin: "4px 0 0",
          }}
        >
          {subtitle}
        </p>
      </div>

      {/* Right Side */}
      <div className="d-flex align-items-center gap-4">

        {/* Notification */}
        <div style={{ position: "relative" }}>
          <div
            className="position-relative og-topbar-bell"
            onClick={() => setShowDropdown((prev) => !prev)}
            style={{
              width: 42,
              height: 42,
              borderRadius: "50%",
              background: darkMode ? "rgba(255,255,255,0.06)" : "#ffffff",
              border: darkMode ? "1px solid rgba(255,255,255,0.1)" : `1px solid ${C.line}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              boxShadow: "0 2px 10px rgba(10,22,40,0.06)",
              transition: "transform 0.18s ease, box-shadow 0.18s ease",
            }}
          >
            <Bell size={18} color={darkMode ? "#cfd9ee" : C.navy} />

            {unreadCount > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: 9,
                  right: 9,
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: C.orange,
                  border: darkMode ? "2px solid #0d1b3a" : "2px solid #ffffff",
                }}
              />
            )}
          </div>

          {showDropdown && (
            <>
              <div
                onClick={() => setShowDropdown(false)}
                style={{ position: "fixed", inset: 0, zIndex: 1040 }}
              />
              <div
                className="rounded-4"
                style={{
                  position: "absolute",
                  top: "52px",
                  right: 0,
                  width: "340px",
                  maxHeight: "400px",
                  overflowY: "auto",
                  background: darkMode ? "#0d1b3a" : "#ffffff",
                  border: `1px solid ${darkMode ? "rgba(255,255,255,0.1)" : C.line}`,
                  boxShadow: "0 20px 50px rgba(0,24,69,0.20)",
                  zIndex: 1050,
                }}
              >
                <div
                  className="fw-bold px-3 py-3"
                  style={{
                    fontSize: "13px",
                    color: darkMode ? "#fff" : C.navy,
                    borderBottom: `1px solid ${darkMode ? "rgba(255,255,255,0.1)" : C.line}`,
                  }}
                >
                  Notifications
                </div>

                {notifications.length === 0 ? (
                  <div className="text-center py-4" style={{ fontSize: "12.5px", color: C.slate }}>
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n._id}
                      className="og-notif-item px-3 py-2"
                      onClick={() => handleNotificationClick(n)}
                      style={{
                        cursor: "pointer",
                        background: n.isRead
                          ? "transparent"
                          : darkMode
                          ? "rgba(255,146,4,0.08)"
                          : "rgba(255,146,4,0.06)",
                        borderBottom: `1px solid ${darkMode ? "rgba(255,255,255,0.06)" : "rgba(0,24,69,0.05)"}`,
                      }}
                    >
                      <div
                        className="fw-bold"
                        style={{ fontSize: "12.5px", color: darkMode ? "#fff" : C.ink }}
                      >
                        {n.title}
                      </div>
                      <div style={{ fontSize: "11.5px", color: C.slate, marginTop: 2 }}>
                        {n.message}
                      </div>
                      <div style={{ fontSize: "10px", color: C.slateLight, marginTop: 4 }}>
                        {timeAgo(n.createdAt)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>

        {/* Profile */}
        <StudentProfileDropdown
          fullName={profile.fullName || "Student"}
          profileImage={profile.profileImage}
        />
      </div>
    </div>
  );
}

export default StudentTopBar;
