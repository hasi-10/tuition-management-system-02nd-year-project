const Notification = require("../models/Notification");

// Every route here is authenticated, so req.user is the verified JWT
// identity. These helpers make sure the id in the URL is actually the
// caller's own — previously any student id could be passed and its
// notifications read back, which exposed one student's notifications to
// another. Admins are exempt so existing admin tooling keeps working.
const isSelfOrAdmin = (req, idFromUrl) =>
  req.user?.role === "admin" || String(req.user?.id) === String(idFromUrl);

const denyOtherUser = (res) =>
  res.status(403).json({ success: false, message: "You can only access your own notifications." });

// =================================
// GET NOTIFICATIONS FOR A STUDENT
// =================================
const getNotificationsForStudent = async (req, res) => {
  try {
    if (!isSelfOrAdmin(req, req.params.studentId)) return denyOtherUser(res);

    const notifications = await Notification.find({
      studentId: req.params.studentId,
    }).sort({ createdAt: -1 });

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    res.json({
      success: true,
      data: notifications,
      unreadCount,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =================================
// GET NOTIFICATIONS FOR A TEACHER/ADMIN RECIPIENT
// =================================
// Study Materials module — "New Printed Material Request" notifications
// for teacher/admin. Same shape as getNotificationsForStudent, just keyed
// on recipientId instead of studentId (see models/Notification.js).
const getNotificationsForRecipient = async (req, res) => {
  try {
    if (!isSelfOrAdmin(req, req.params.recipientId)) return denyOtherUser(res);

    const notifications = await Notification.find({
      recipientId: req.params.recipientId,
    }).sort({ createdAt: -1 });

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    res.json({
      success: true,
      data: notifications,
      unreadCount,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =================================
// MARK ONE NOTIFICATION AS READ
// =================================
const markAsRead = async (req, res) => {
  try {
    // Loaded first so ownership can be checked before anything is written —
    // otherwise any notification id could be marked read by any caller.
    const existing = await Notification.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    const owner = existing.studentId || existing.recipientId;
    if (!isSelfOrAdmin(req, owner)) return denyOtherUser(res);

    const notification = await Notification.findByIdAndUpdate(
      req.params.id,
      { isRead: true },
      { new: true }
    );

    res.json({
      success: true,
      data: notification,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =================================
// MARK ALL AS READ FOR A STUDENT
// =================================
const markAllAsRead = async (req, res) => {
  try {
    if (!isSelfOrAdmin(req, req.params.studentId)) return denyOtherUser(res);

    await Notification.updateMany(
      { studentId: req.params.studentId, isRead: false },
      { isRead: true }
    );

    res.json({
      success: true,
      message: "All notifications marked as read",
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

module.exports = {
  getNotificationsForStudent,
  getNotificationsForRecipient,
  markAsRead,
  markAllAsRead,
};
