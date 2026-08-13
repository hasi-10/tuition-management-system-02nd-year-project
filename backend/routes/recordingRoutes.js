const express = require("express");
const router = express.Router();

const videoUpload = require("../middleware/videoUpload");
const {
  uploadRecording,
  streamRecording,
  getRecordingsForStudent,
} = require("../controllers/RecordingController");
const requireActivePayment = require("../middleware/requireActivePayment");
const { requireAuth, requireRole } = require("../middleware/auth");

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

// Stream a recording (student, view-limited) — ?studentId=... query param
router.get(
  "/:id/recording",
  requireActivePayment((req) => (req.query?.studentId ? { studentId: req.query.studentId } : null)),
  streamRecording
);

// List available recordings for a student (their enrolled courses only)
router.get(
  "/student/:studentId/recordings",
  requireActivePayment((req) => ({ studentId: req.params.studentId })),
  getRecordingsForStudent
);

module.exports = router;
