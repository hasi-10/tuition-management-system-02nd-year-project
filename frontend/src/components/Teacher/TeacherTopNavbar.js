import React, { useEffect, useState } from "react";
import NotificationBell from "../NotificationBell";
import API from "../../services/api";

import TeacherProfileDropdown from "./TeacherProfileDropdown";

function TeacherTopNavbar({
  title = "Welcome back",
  subtitle = "",
}) {

  const [teacher, setTeacher] = useState({
    name: "Teacher",
    profileImage: "",
  });

  // ---- notifications ----
  // Teacher notifications are addressed with `recipientId` (students use
  // `studentId`) — same collection, same endpoints, no second system.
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

  // Persists the dismissal after the animation, reusing the existing
  // PUT /notifications/:id/dismiss — it already resolves recipientId owners.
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

    const userId = localStorage.getItem("userId");

    if (!userId) return;

    API.get(`/teachers/user/${userId}`)
      .then((res) => {
        setTeacher(res.data);
      })
      .catch((err) => {
        console.log(err);
      });

  }, []);

  return (
    <div className="bg-white shadow-sm px-5 py-3 d-flex justify-content-between align-items-center">

      <div>
<h2 className="fw-bold mb-0">
  {title}
  {title === "Welcome back" && teacher.name
    ? `, ${teacher.name}`
    : ""}
</h2>

        <small className="text-muted">
          {subtitle}
        </small>
      </div>

      <div className="d-flex align-items-center">

        <div className="me-4">
          <NotificationBell
            items={notifications}
            unreadCount={unreadCount}
            onOpenItem={handleNotificationClick}
            onDismiss={handleDismiss}
          />
        </div>

        <TeacherProfileDropdown
          fullName={teacher.name}
          profileImage={teacher.profileImage}
        />

      </div>

    </div>
  );
}

export default TeacherTopNavbar;