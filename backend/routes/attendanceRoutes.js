const express = require("express");
const router = express.Router();

// getClassAttendance reuses the existing AttendanceReportController.
// joinAttendance/leaveAttendance/getStudentAttendance live in the new
// controllers/attendanceController.js — an additional, focused controller
// for these /api/attendance/* endpoints, not a second Attendance model
// (it reuses the same models/Attendance.js unchanged in shape).
const { getClassAttendance } = require("../controllers/AttendanceReportController");
const { joinAttendance, leaveAttendance, getStudentAttendance } = require("../controllers/attendanceController");
const requireActivePayment = require("../middleware/requireActivePayment");
const { attachUserIfPresent, pinStudentParam } = require("../middleware/auth");

router.post(
  "/join",
  requireActivePayment((req) => (req.body?.studentId ? { studentId: req.body.studentId } : null)),
  joinAttendance
);
// Leaving an already-joined session is left ungated on purpose — access
// was already checked when they joined, and the request body only has
// attendanceId (not studentId), so there's nothing cheap to check here
// without an extra lookup. Blocking a clean "leave" would just strand
// their attendance row half-open.
router.patch("/leave", leaveAttendance);
router.get(
  "/student/:studentId",
  attachUserIfPresent,
  pinStudentParam("studentId"),
  requireActivePayment((req) => ({ studentId: req.params.studentId })),
  getStudentAttendance
);
// Teacher/admin-facing class roster — not student-facing, left ungated.
router.get("/class/:sessionId", getClassAttendance);

module.exports = router;
