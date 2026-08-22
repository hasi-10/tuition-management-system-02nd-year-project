import React, { useState, useEffect } from "react";
import NotificationBell from "./NotificationBell";
import API from "../services/api";
import StudentProfileDropdown from "./StudentProfileDropdown";

// Cache keys for the logged-in student's display details. The name is
// fetched once and remembered, so navigating between pages renders it
// immediately instead of flashing the "Student" placeholder while a request
// is in flight. Cleared by the sidebar's logout (localStorage.clear()).
const NAME_KEY = "studentFullName";
const IMAGE_KEY = "studentProfileImage";
// The profile document's own id, cached alongside the name and photo. Needed
// because a photo stored on Google Drive is addressed by RECORD, not by
// filename — without an id the avatar could only be resolved for photos that
// still happen to sit in backend/uploads/.
const ID_KEY = "studentProfileId";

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

  // The logged-in student's own display details. Previously this component
  // rendered `student.fullName || "Student"` straight from a prop, and each
  // page passed its own copy — pages that never loaded a profile (most of
  // them) therefore always showed the "Student" placeholder. Resolving it
  // here instead means every page that renders this top bar gets the real
  // name, with no per-page change and no duplicated auth logic.
  const [profile, setProfile] = useState(() => ({
    fullName: student?.fullName || localStorage.getItem(NAME_KEY) || "",
    profileImage: student?.profileImage || localStorage.getItem(IMAGE_KEY) || "",
    _id: student?._id || localStorage.getItem(ID_KEY) || "",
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
      if (student._id) localStorage.setItem(ID_KEY, student._id);
      setProfile({
        fullName: student.fullName,
        _id: student._id || localStorage.getItem(ID_KEY) || "",
        // Falls back to the cached image. Most pages pass only a name in
        // `student`, and reading student.profileImage alone blanked the photo
        // on every one of them — which is why the avatar appeared on some
        // pages and not others.
        profileImage: student.profileImage || localStorage.getItem(IMAGE_KEY) || "",
      });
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
        // Either id works: the backend's profile-photo route matches a profile
        // on userId OR on its own _id.
        const profileId = String(data.userId?._id || data.userId || data._id || "");
        if (profileId) localStorage.setItem(ID_KEY, profileId);
        setProfile({
          fullName: data.fullName,
          profileImage: data.profileImage || "",
          _id: profileId,
        });
      })
      .catch(() => {
        // A missing/failed profile just leaves the cached or placeholder
        // name in place — the top bar must never break a page.
      });

    return () => {
      cancelled = true;
    };
  }, [student?.fullName, student?.profileImage, student?._id]);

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

      // Deliberately NOT re-fetching here. A refetch mid-animation replaces
      // the whole array and yanks the row out from under its slide-out.
      // Patching the single record locally keeps the list stable so only the
      // clicked row animates, and keeps the badge honest without a round
      // trip. The 30s poll reconciles with the server soon after anyway.
      setNotifications((prev) =>
        prev.map((n) => (n._id === notification._id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.log(err);
    }
  };

  // Persists "hide this from my list" once the slide-out has finished.
  // Sets `dismissed: true` server-side — the document is never deleted, so
  // the notification survives as history and simply stops being returned by
  // this student's fetch. Returns true/false so the bell can restore the row
  // if the request failed, rather than pretending it was dismissed.
  const handleDismiss = async (notification) => {
    try {
      await API.put(`/notifications/${notification._id}/dismiss`);
      setNotifications((prev) => prev.filter((n) => n._id !== notification._id));
      return true;
    } catch (err) {
      console.log(err);
      return false;
    }
  };

  // Uses the existing PUT /notifications/:studentId/read-all endpoint —
  // already authenticated and ownership-checked server-side, so a student
  // can only ever clear their own.
  const handleMarkAllRead = async () => {
    try {
      const studentId = localStorage.getItem("userId");
      if (!studentId) return;
      await API.put(`/notifications/${studentId}/read-all`);
      loadNotifications();
    } catch (err) {
      console.log(err);
    }
  };

  // NOTE: the old inline dropdown (and its timeAgo helper) now live in
  // components/NotificationBell.js — this top bar keeps only the data
  // loading, so there is one bell implementation rather than two.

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

        {/* Notification — presentational bell + dropdown. This component
            owns no fetching: the data below is the same authenticated
            /api/notifications payload this top bar already loads and polls,
            so there is still exactly one notification system. */}
        <NotificationBell
          darkMode={darkMode}
          items={notifications}
          unreadCount={unreadCount}
          onOpenItem={handleNotificationClick}
          onDismiss={handleDismiss}
          onMarkAllRead={handleMarkAllRead}
        />

        {/* Profile */}
        <StudentProfileDropdown
          fullName={profile.fullName || "Student"}
          person={profile}
        />
      </div>
    </div>
  );
}

export default StudentTopBar;
