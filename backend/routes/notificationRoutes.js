const express = require("express");
const router = express.Router();

const { requireAuth } = require("../middleware/auth");

const {
  getNotificationsForStudent,
  getNotificationsForRecipient,
  markAsRead,
  markAllAsRead,
  dismissNotification,
} = require("../controllers/NotificationController");

// Every notification route now requires a real JWT. Before this, the id in
// the URL was trusted blindly, so anyone could read (or mark read) any
// student's notifications just by changing it. requireAuth establishes who
// the caller actually is; each controller then checks that the id in the URL
// is that same user (admins excepted).
router.use(requireAuth);

// Registered before "/:studentId" below — otherwise Express would match
// "/recipient/xyz" as a :studentId param on that route instead.
router.get("/recipient/:recipientId", getNotificationsForRecipient);

router.get("/:studentId", getNotificationsForStudent);
router.put("/:id/read", markAsRead);
// Hides a notification from its owner's list. Sets `dismissed: true` only —
// this is NOT a delete, and no delete route exists on this router.
router.put("/:id/dismiss", dismissNotification);
router.put("/:studentId/read-all", markAllAsRead);

module.exports = router;
