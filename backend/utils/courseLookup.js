// Resolves "which Course does this thing belong to" for records that carry
// the course's identifying attributes instead of a courseId.
//
// The YouTube Recording model (models/Recording.js) has no courseId — a
// recording is tied to a course by teacher + subject + grade + classType,
// which is exactly how recordingsController.getRecordingsForCourse already
// matches them. The per-course payment gate needs a real courseId, so this
// performs that same match in one shared place rather than each route
// re-deriving it.

const Course = require("../models/Course/course");

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// subject is compared case-insensitively and whitespace-tolerantly because
// Teacher.subject is free-typed with no schema-level trim, and real rows
// contain values like "Geography " — the same reason the recordings
// controller matches this way.
function subjectMatcher(subject) {
  return { $regex: new RegExp(`^\\s*${escapeRegex(String(subject).trim())}\\s*$`, "i") };
}

// Returns the courseId a recording belongs to, or null when no course
// matches (e.g. the course was deleted). A null result means the payment
// gate has no specific course to check.
async function courseIdForRecording(recording) {
  if (!recording) return null;

  const course = await Course.findOne({
    teacherId: recording.teacherId,
    subject: subjectMatcher(recording.subject),
    grade: String(recording.grade || "").trim(),
    classType: recording.classType && String(recording.classType).trim()
      ? String(recording.classType).trim()
      : null,
  });

  return course ? course._id : null;
}

// Same match, but from the loose subject/grade/classType a list endpoint is
// queried with (GET /api/recordings/course?subject=..&grade=..).
async function courseIdForSubjectGrade({ subject, grade, classType, teacherId } = {}) {
  if (!subject || !grade) return null;

  const query = {
    subject: subjectMatcher(subject),
    grade: String(grade).trim(),
    classType: classType && String(classType).trim() ? String(classType).trim() : null,
  };
  if (teacherId) query.teacherId = teacherId;

  const course = await Course.findOne(query);
  return course ? course._id : null;
}

module.exports = { courseIdForRecording, courseIdForSubjectGrade, subjectMatcher };
