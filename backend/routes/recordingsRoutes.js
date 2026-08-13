const express = require("express");
const router = express.Router();

const {
  getAllRecordings,
  getRecordingById,
  deleteRecording,
  getRecordingsForCourse,
  watchRecording,
} = require("../controllers/recordingsController");
const requireActivePayment = require("../middleware/requireActivePayment");

// Admin/teacher management endpoints — not student-facing, left ungated.
router.get("/", getAllRecordings);

// Must be registered before "/:id" — otherwise Express would match
// "/course" as an :id param on the route below.
router.get("/course", getRecordingsForCourse);

router.get("/:id", getRecordingById);

// Actually watching a recording is the student-facing action this
// protects — listing/detail above stay ungated since teacher/admin pages
// use them too.
router.post(
  "/:id/watch",
  requireActivePayment((req) => (req.body?.studentId ? { studentId: req.body.studentId } : null)),
  watchRecording
);

router.delete("/:id", deleteRecording);

module.exports = router;
