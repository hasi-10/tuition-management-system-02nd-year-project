const express = require("express");
const router = express.Router();

const {
  getCourseAttendanceReport,
  getStudentAttendanceReport,
  getSessionAttendanceCount,
} = require("../controllers/AttendanceReportController");
const requireActivePayment = require("../middleware/requireActivePayment");
const { attachUserIfPresent, pinStudentParam } = require("../middleware/auth");

// Teacher/admin-facing (a whole course's roster) — not student-facing, left ungated.
router.get("/course/:courseId", getCourseAttendanceReport);

// A student's own attendance percentage report ("Performance Reports").
router.get(
  "/student/:studentId",
  attachUserIfPresent,
  pinStudentParam("studentId"),
  requireActivePayment((req) => ({ studentId: req.params.studentId })),
  getStudentAttendanceReport
);

// Teacher/admin-facing (one session's headcount) — not student-facing, left ungated.
router.get("/session/:sessionId", getSessionAttendanceCount);

module.exports = router;
