const express = require("express");
const router = express.Router();

const {
  joinSession,
  cancelSession,
  endSession,
  leaveSession,
  scheduleSession,
  deleteSession,
  getSessionsForCourse,
} = require("../controllers/SessionController");
const { getFilteredSessions, getCourseFilterOptions } = require("../controllers/SessionFilterController");
const requireActivePayment = require("../middleware/requireActivePayment");

// Scheduled-classes lookup for the "Scheduled Class" dropdown on the
// attendance analytics pages — read-only, doesn't touch attendance data.
router.get("/filter", getFilteredSessions);

// Cascading Subject/Grade/Class Type option lists for the same filter
// flow (Teacher -> Subject -> Grade -> Class Type -> Date -> Scheduled
// Class) — read-only, doesn't touch attendance data.
router.get("/course-filter-options", getCourseFilterOptions);

// Schedule an ad-hoc extra/make-up class for one of the teacher's real
// courses ("Schedule new class") — reaches real enrolled students
router.post("/schedule", scheduleSession);

// Join a session (marks attendance, gates on enrollment/open-close/time
// window) — this is the real "Live Classes / Join Class" entry point, so
// it's also gated on an active monthly payment.
router.post(
  "/:id/join",
  requireActivePayment((req) => (req.body?.studentId ? { studentId: req.body.studentId } : null)),
  joinSession
);

// Leave a session (student) — records leftAt on their Attendance row
router.put("/:id/leave", leaveSession);

// Cancel a session (teacher) — notifies enrolled students
router.put("/:id/cancel", cancelSession);

// End a session (teacher, manual)
router.put("/:id/end", endSession);

// Delete a session permanently (teacher)
router.delete("/:id", deleteSession);

// List sessions for a course (teacher view)
router.get("/course/:courseId", getSessionsForCourse);

module.exports = router;
