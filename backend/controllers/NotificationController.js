const Notification = require("../models/Notification");

// =================================
// GET NOTIFICATIONS FOR A STUDENT
// =================================
const getNotificationsForStudent = async (req, res) => {
  try {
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
    const notification = await Notification.findByIdAndUpdate(
      req.params.id,
      { isRead: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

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
