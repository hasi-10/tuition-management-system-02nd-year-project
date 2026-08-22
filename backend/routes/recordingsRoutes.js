const express = require("express");
const router = express.Router();

const {
  getAllRecordings,
  getRecordingById,
  deleteRecording,
  getRecordingsForCourse,
  watchRecording,
  getWatchRecords,
  grantExtraViews,
} = require("../controllers/recordingsController");
const requireActiveCourseAccess = require("../middleware/requireActiveCourseAccess");
const { attachUserIfPresent, requireAuth, requireRole } = require("../middleware/auth");
const Recording = require("../models/Recording");
const { courseIdForRecording, courseIdForSubjectGrade } = require("../utils/courseLookup");

const RECORDING_EXPIRED =
  "Your monthly payment for this course has expired. Please renew your payment to watch recordings.";

// A Recording has no courseId of its own — it is tied to a course by
// teacher + subject + grade + classType (see utils/courseLookup.js).
const recordingCourseId = async (req) =>
  courseIdForRecording(await Recording.findById(req.params.id));

// The recordings list.
//
// Was ungated and returned EVERY teacher's recordings to anyone who asked.
// It now requires a JWT, and the controller scopes the result by role: an
// admin sees them all, a teacher sees only the recordings uploaded for them.
// That is what makes "a teacher can only see his own videos" true on the
// server, rather than relying on the page to filter.
router.get("/", requireAuth, requireRole("teacher", "admin"), getAllRecordings);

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

// Watch records — who watched what, how often, and who is locked out.
// ADMIN ONLY: it exposes every student's viewing history across all teachers.
// Registered BEFORE "/:id" or Express would match "watch-records" as an id.
router.get("/watch-records", requireAuth, requireRole("admin"), getWatchRecords);

// "Give access again" — raises one student's allowance for one recording.
// ADMIN ONLY, matching who owns the rest of the recording lifecycle.
router.post(
  "/watch-records/:recordingId/:studentId/grant",
  requireAuth,
  requireRole("admin"),
  grantExtraViews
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

// ADMIN ONLY. Was completely ungated — anyone who knew a recording id could
// delete it. Now that the admin owns the whole upload lifecycle, removing a
// recording is theirs too. (This deletes only the MongoDB document; the
// YouTube video itself is still left untouched, unchanged from before.)
router.delete("/:id", requireAuth, requireRole("admin"), deleteRecording);

module.exports = router;
