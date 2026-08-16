const express = require("express");
const router = express.Router();

const videoUpload = require("../middleware/videoUpload");
const {
  uploadRecording,
  streamRecording,
  getRecordingsForStudent,
} = require("../controllers/RecordingController");
const requireActiveCourseAccess = require("../middleware/requireActiveCourseAccess");
const { requireAuth, requireRole } = require("../middleware/auth");
const ClassSession = require("../models/ClassSession");

const RECORDING_EXPIRED =
  "Your monthly payment for this course has expired. Please renew your payment to watch recordings.";

// These recordings hang off a ClassSession, which carries the courseId.
const sessionCourseId = async (req) => {
  const session = await ClassSession.findById(req.params.id);
  return session ? session.courseId : null;
};

// Upload a recording for a session — Teacher and Admin both use this same
// endpoint/controller/model (no duplicate route, no duplicate business
// logic). requireAuth reads the real JWT issued at login; requireRole
// checks the role embedded in that token, not anything client-supplied —
// a student calling this directly gets 401/403, same as any other role.
// Placed before the multipart parser so an unauthorized request is
// rejected before any file bytes are read.
router.post(
  "/:id/recording",
  requireAuth,
  requireRole("teacher", "admin"),
  videoUpload.single("recording"),
  uploadRecording
);

// Stream a recording (student, view-limited). requireAuth so the viewer is
// identified by their JWT — the old ?studentId= query param let any caller
// name a paid student and stream the file.
router.get(
  "/:id/recording",
  requireAuth,
  requireActiveCourseAccess(sessionCourseId, { message: RECORDING_EXPIRED }),
  streamRecording
);

// List available recordings for a student. Identity comes from the JWT, and
// the controller filters to the student's own courses; per-course payment
// filtering happens inside getRecordingsForStudent so a partly-expired
// student still sees the courses they DO pay for.
router.get(
  "/student/:studentId/recordings",
  requireAuth,
  getRecordingsForStudent
);

module.exports = router;
