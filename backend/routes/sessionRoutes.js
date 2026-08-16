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
const requireActiveCourseAccess = require("../middleware/requireActiveCourseAccess");
const { attachUserIfPresent, requireAuth } = require("../middleware/auth");
const ClassSession = require("../models/ClassSession");

// A session belongs to exactly one course, so the payment gate for any
// session route is "is this student paid up for that session's course".
const sessionCourseId = async (req) => {
  const session = await ClassSession.findById(req.params.id);
  return session ? session.courseId : null;
};

const CLASS_EXPIRED =
  "Your monthly payment for this class has expired. Please renew your payment to join the class.";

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
// requireAuth so the student is identified by their JWT, not by the
// studentId in the request body — otherwise an expired student could pass a
// paid classmate's id and the gate would let them through.
router.post(
  "/:id/join",
  requireAuth,
  requireActiveCourseAccess(sessionCourseId, { message: CLASS_EXPIRED }),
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

// List sessions for a course (teacher view). Gated for students only:
// the payload carries the Google Meet link, so an expired student calling
// this directly would otherwise still get a way into the live class.
// Teachers/admins pass through untouched.
router.get(
  "/course/:courseId",
  attachUserIfPresent,
  requireActiveCourseAccess((req) => req.params.courseId, { message: CLASS_EXPIRED }),
  getSessionsForCourse
);

module.exports = router;
