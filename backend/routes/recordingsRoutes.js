const express = require("express");
const router = express.Router();

const {
  getAllRecordings,
  getRecordingById,
  deleteRecording,
  getRecordingsForCourse,
  watchRecording,
} = require("../controllers/recordingsController");
const requireActiveCourseAccess = require("../middleware/requireActiveCourseAccess");
const { attachUserIfPresent, requireAuth } = require("../middleware/auth");
const Recording = require("../models/Recording");
const { courseIdForRecording, courseIdForSubjectGrade } = require("../utils/courseLookup");

const RECORDING_EXPIRED =
  "Your monthly payment for this course has expired. Please renew your payment to watch recordings.";

// A Recording has no courseId of its own — it is tied to a course by
// teacher + subject + grade + classType (see utils/courseLookup.js).
const recordingCourseId = async (req) =>
  courseIdForRecording(await Recording.findById(req.params.id));

// Admin/teacher management endpoint — not student-facing, left ungated.
router.get("/", getAllRecordings);

// Must be registered before "/:id" — otherwise Express would match
// "/course" as an :id param on the route below.
//
// Gated for students: this is the student Course Recordings list, so an
// expired student must not get the recording metadata (or its YouTube id)
// for a course they no longer pay for.
router.get(
  "/course",
  attachUserIfPresent,
  requireActiveCourseAccess(
    (req) => courseIdForSubjectGrade(req.query),
    { message: RECORDING_EXPIRED }
  ),
  getRecordingsForCourse
);

// Detail by id — gated for students for the same reason: the payload
// carries youtubeVideoId, which is all that is needed to watch it.
// Teacher/admin callers pass straight through.
router.get(
  "/:id",
  attachUserIfPresent,
  requireActiveCourseAccess(recordingCourseId, { message: RECORDING_EXPIRED }),
  getRecordingById
);

// Actually watching a recording. requireAuth so the student is identified
// by their JWT rather than req.body.studentId, which the caller controls.
router.post(
  "/:id/watch",
  requireAuth,
  requireActiveCourseAccess(recordingCourseId, { message: RECORDING_EXPIRED }),
  watchRecording
);

// Left exactly as it was — teacher/admin management, out of scope here.
router.delete("/:id", deleteRecording);

module.exports = router;
