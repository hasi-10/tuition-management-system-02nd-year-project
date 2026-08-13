const fs = require("fs");
const path = require("path");

const StudentMaterialSubmission = require("../models/StudentMaterialSubmission");
const StudyMaterial = require("../models/StudyMaterial");
const Course = require("../models/Course/course");
const Teacher = require("../models/Teacher/teacher");
const Enrollment = require("../models/Enrollment/enrollment");
const StudentProfile = require("../models/StudentProfile");
const User = require("../models/User");

// Same physical folder materialUpload.js (and StudyMaterial's own PDFs)
// already write to — reusing the existing file-storage approach exactly,
// not introducing a second one. Filenames are timestamp-prefixed by the
// shared multer config, so collisions between a teacher's lesson PDF and
// a student's handwritten PDF are not a realistic concern.
const FILES_DIR = path.join(__dirname, "..", "uploads", "materials");

// =================================
// UPLOAD HANDWRITTEN SUBMISSION (student) — POST /api/student-submissions
// Identity comes ONLY from the verified JWT (req.user.id) — never from
// anything in the request body, per the "do not trust a studentId sent
// from the frontend" requirement.
// =================================
const uploadSubmission = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "A PDF file is required." });
    }

    const studentId = req.user.id;
    const { courseId, studyMaterialId } = req.body;

    if (!courseId || !studyMaterialId) {
      return res.status(400).json({ success: false, message: "courseId and studyMaterialId are required." });
    }

    const [course, material, enrollment] = await Promise.all([
      Course.findById(courseId),
      StudyMaterial.findById(studyMaterialId),
      // The real enrollment/access check — a student can only submit for a
      // course they are actively enrolled in, exactly like every other
      // student-facing action in this app.
      Enrollment.findOne({ studentId, courseId, status: "Active" }),
    ]);

    if (!course) return res.status(404).json({ success: false, message: "Course not found." });
    if (!material) return res.status(404).json({ success: false, message: "Study material not found." });
    if (material.courseId.toString() !== courseId) {
      return res.status(400).json({ success: false, message: "That material does not belong to the selected course." });
    }
    if (!enrollment) {
      return res.status(403).json({ success: false, message: "You are not enrolled in this course." });
    }

    const [user, profile] = await Promise.all([
      User.findById(studentId),
      StudentProfile.findOne({ userId: studentId }),
    ]);
    const studentName = profile?.fullName || user?.name || "";

    const submission = await StudentMaterialSubmission.create({
      studentId,
      studentName,
      courseId,
      teacherId: course.teacherId,
      studyMaterialId,
      materialTitle: material.lessonTitle,
      subject: course.subject,
      grade: course.grade,
      classType: course.classType || null,
      fileUrl: req.file.filename,
      fileName: req.file.originalname,
    });

    res.status(201).json({ success: true, message: "Submission uploaded successfully", data: submission });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET MY SUBMISSIONS (student) — GET /api/student-submissions/my
// =================================
const getMySubmissions = async (req, res) => {
  try {
    const list = await StudentMaterialSubmission.find({ studentId: req.user.id }).sort({ createdAt: -1 });
    res.json({ success: true, data: list });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET SUBMISSIONS FOR A TEACHER'S OWN CLASSES — GET /api/student-submissions/teacher
// teacherId is resolved from the JWT's user id -> the real Teacher
// document, never accepted as a param — a teacher can only ever see
// submissions tied to their own classes.
// =================================
const getSubmissionsForTeacher = async (req, res) => {
  try {
    const teacher = await Teacher.findOne({ userId: req.user.id });
    if (!teacher) return res.json({ success: true, data: [] });

    const list = await StudentMaterialSubmission.find({ teacherId: teacher._id }).sort({ createdAt: -1 });
    res.json({ success: true, data: list });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET ALL SUBMISSIONS (admin) — GET /api/student-submissions
// =================================
const getAllSubmissions = async (req, res) => {
  try {
    const list = await StudentMaterialSubmission.find().sort({ createdAt: -1 });
    res.json({ success: true, data: list });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// Shared ownership check for view/download — student may only reach
// their own submission; teacher only one tied to their own Teacher
// document; admin always allowed. Returns the submission or sends the
// appropriate error response itself (returns null in that case).
const loadSubmissionForRole = async (req, res) => {
  const submission = await StudentMaterialSubmission.findById(req.params.id);
  if (!submission) {
    res.status(404).json({ success: false, message: "Submission not found." });
    return null;
  }

  if (req.user.role === "student" && submission.studentId.toString() !== req.user.id) {
    res.status(403).json({ success: false, message: "You can only access your own submission." });
    return null;
  }

  if (req.user.role === "teacher") {
    const teacher = await Teacher.findOne({ userId: req.user.id });
    if (!teacher || submission.teacherId.toString() !== teacher._id.toString()) {
      res.status(403).json({ success: false, message: "This submission does not belong to one of your classes." });
      return null;
    }
  }

  // admin: no further check
  return submission;
};

// =================================
// VIEW SUBMISSION (inline) — GET /api/student-submissions/:id/view
// =================================
const viewSubmission = async (req, res) => {
  try {
    const submission = await loadSubmissionForRole(req, res);
    if (!submission) return;

    const filePath = path.join(FILES_DIR, submission.fileUrl);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: "File missing on server." });
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "inline");
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// DOWNLOAD SUBMISSION — GET /api/student-submissions/:id/download
// =================================
const downloadSubmission = async (req, res) => {
  try {
    const submission = await loadSubmissionForRole(req, res);
    if (!submission) return;

    const filePath = path.join(FILES_DIR, submission.fileUrl);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: "File missing on server." });
    }

    const downloadName = submission.fileName || `${submission.materialTitle || "submission"}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${downloadName.replace(/"/g, "")}"`);
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// DELETE SUBMISSION (admin only) — DELETE /api/student-submissions/:id
// Removes this one submission's own record + its own file only — never
// touches the original StudyMaterial (the teacher's lesson PDF) the
// student submitted work against.
// =================================
const deleteSubmission = async (req, res) => {
  try {
    const submission = await StudentMaterialSubmission.findByIdAndDelete(req.params.id);
    if (!submission) {
      return res.status(404).json({ success: false, message: "Submission not found." });
    }

    const filePath = path.join(FILES_DIR, submission.fileUrl);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    res.json({ success: true, message: "Submission deleted successfully" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  uploadSubmission,
  getMySubmissions,
  getSubmissionsForTeacher,
  getAllSubmissions,
  viewSubmission,
  downloadSubmission,
  deleteSubmission,
};
