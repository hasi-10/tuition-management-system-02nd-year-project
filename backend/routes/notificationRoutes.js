const express = require("express");
const router = express.Router();

const {
  getNotificationsForStudent,
  getNotificationsForRecipient,
  markAsRead,
  markAllAsRead,
} = require("../controllers/NotificationController");

// Registered before "/:studentId" below — otherwise Express would match
// "/recipient/xyz" as a :studentId param on that route instead.
router.get("/recipient/:recipientId", getNotificationsForRecipient);

router.get("/:studentId", getNotificationsForStudent);
router.put("/:id/read", markAsRead);
router.put("/:studentId/read-all", markAllAsRead);

module.exports = router;
