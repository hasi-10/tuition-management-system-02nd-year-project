const fs = require("fs");
const path = require("path");
const { resolveLocalFile, streamFileToResponse } = require("../utils/localFileStream");
const mongoose = require("mongoose");

const driveStorage = require("../utils/driveStorage");
const StudentMaterialSubmission = require("../models/StudentMaterialSubmission");
const StudyMaterial = require("../models/StudyMaterial");
const Course = require("../models/Course/course");
const Teacher = require("../models/Teacher/teacher");
const Enrollment = require("../models/Enrollment/enrollment");
const StudentProfile = require("../models/StudentProfile");
const User = require("../models/User");
// The exact same shared Drive service the Teacher study-material
// controller uses — one implementation serves both upload flows and both
// download flows.
const googleDriveService = require("../services/googleDriveService");

// Legacy local-disk location — same folder StudyMaterial's own pre-migration
// PDFs used, kept only as a fallback for records uploaded before the
// Google Drive migration. Nothing new is written here anymore;
// materialUpload.js now keeps files in memory only.
const FILES_DIR = path.join(__dirname, "..", "uploads", "materials");

// =================================
// UPLOAD HANDWRITTEN SUBMISSION (student) — POST /api/student-submissions
// Identity comes ONLY from the verified JWT (req.user.id) — never from
// anything in the request body, per the "do not trust a studentId sent
// from the frontend" requirement. The file itself now goes straight to
// Google Drive through the same shared googleDriveService the teacher
// upload uses — req.file.buffer (from materialUpload's memoryStorage) is
// never written to local disk.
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
      // Membership only. Whether that access is still current is decided by
      // the route's requireActiveCourseAccess gate, which computes it from
      // the payment's month-end expiry against the clock — the stored
      // status flag can lag and would otherwise block a paid student.
      Enrollment.findOne({ studentId, courseId }),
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

    // Pre-generate the id so the uploaded file can be named after the
    // record it belongs to — mirrors exactly what the teacher upload does.
    const submissionId = new mongoose.Types.ObjectId();

    // Phase 6: written answers go to the centralized "Written Answers" folder.
    //
    // Previously each student got their own folder under "Student Submissions",
    // which meant a new Drive folder per student and an extra API round-trip
    // per upload. The owning record is now identified by the filename prefix
    // and by appProperties instead — and nothing ever SEARCHES Drive for a
    // file, because driveFileId is stored in MongoDB and is what every read
    // uses. Submissions already sitting in "Student Submissions/<studentId>/"
    // are left exactly where they are: they are on Drive and working, and
    // moving them would risk live data for no functional gain.
    let uploaded;
    try {
      const stored = await driveStorage.storeFile({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        folder: "writtenAnswers",
        ownerId: studentId,
        recordId: submissionId,
        kind: "written-answer",
        uploadedBy: studentId,
      });
      // Mapped back to the shape the rest of this function already expects.
      uploaded = {
        fileId: stored.fileId,
        fileName: stored.fileName,
        logicalPath: `Written Answers/${stored.fileName}`,
        folderId: "",
      };
    } catch (driveErr) {
      console.log("Drive upload error:", driveErr);
      return res.status(502).json({
        success: false,
        message: "Unable to upload your submission to Google Drive. Please try again.",
      });
    }

    const submission = await StudentMaterialSubmission.create({
      _id: submissionId,
      studentId,
      studentName,
      courseId,
      teacherId: course.teacherId,
      studyMaterialId,
      materialTitle: material.lessonTitle,
      subject: course.subject,
      grade: course.grade,
      classType: course.classType || null,
      // Legacy fields kept populated so any code still reading
      // fileUrl/fileName directly keeps working.
      fileUrl: uploaded.fileId,
      fileName: req.file.originalname,
      storageProvider: "drive",
      driveFileId: uploaded.fileId,
      storageKey: uploaded.logicalPath,
      storageBucket: uploaded.folderId || "",
      originalFileName: req.file.originalname,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
    });

    res.status(201).json({ success: true, message: "Submission uploaded successfully", data: submission });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: "Unable to upload your submission. Please try again." });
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
    res.status(404).json({ success: false, message: "Submission could not be found." });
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
// VIEW / DOWNLOAD — shared resolver
// GET /api/student-submissions/:id/view    (inline)
// GET /api/student-submissions/:id/download (attachment)
// Serves all three audiences off one code path — a student fetching their
// own submission, a teacher fetching one from their own class, and an
// admin fetching any. loadSubmissionForRole above has already enforced
// which of those the caller is allowed to be.
//
// Same drive-vs-local resolution as StudyMaterialController, using the same
// shared service: a "drive" record is streamed back through this backend
// (Drive has no signed URLs, and sharing files link-publicly would defeat
// the ownership checks above); a pre-migration "local" record falls back to
// the original disk-streaming behavior.
// =================================
const resolveAndSendSubmissionFile = async (req, res, { inline }) => {
  try {
    const submission = await loadSubmissionForRole(req, res);
    if (!submission) return;

    const displayName = submission.fileName || submission.originalFileName || `${submission.materialTitle || "submission"}.pdf`;
    const contentDisposition = inline
      ? "inline"
      : `attachment; filename="${displayName.replace(/"/g, "")}"`;

    if (submission.storageProvider === "drive" && submission.driveFileId) {
      let file;
      try {
        file = await googleDriveService.downloadFile(submission.driveFileId);
      } catch (driveErr) {
        console.log("Drive download error:", driveErr);
        return res.status(502).json({
          success: false,
          message: "Unable to download this submission. Please try again.",
        });
      }

      if (!file) {
        return res.status(404).json({ success: false, message: "This submission's file is no longer available." });
      }

      res.setHeader("Content-Type", submission.mimeType || file.meta.mimeType || "application/pdf");
      res.setHeader("Content-Disposition", contentDisposition);
      if (file.meta.size) res.setHeader("Content-Length", file.meta.size);

      file.stream.on("error", (streamErr) => {
        console.log("Drive stream error:", streamErr);
        res.destroy();
      });

      return file.stream.pipe(res);
    }

    // Legacy local-disk fallback. Same guard as StudyMaterialController: a
    // blank fileUrl would otherwise resolve to FILES_DIR and crash the server.
    const filePath = resolveLocalFile(FILES_DIR, submission.fileUrl);
    if (!filePath) {
      return res.status(404).json({ success: false, message: "This submission's file is no longer available." });
    }

    res.setHeader("Content-Type", submission.mimeType || "application/pdf");
    res.setHeader("Content-Disposition", contentDisposition);
    streamFileToResponse(filePath, res);
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: "Unable to download this submission. Please try again." });
  }
};

const viewSubmission = (req, res) => resolveAndSendSubmissionFile(req, res, { inline: true });
const downloadSubmission = (req, res) => resolveAndSendSubmissionFile(req, res, { inline: false });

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
      return res.status(404).json({ success: false, message: "Submission could not be found." });
    }

    if (submission.storageProvider === "drive" && submission.driveFileId) {
      await googleDriveService.deleteFile(submission.driveFileId);
    } else if (submission.fileUrl) {
      const filePath = path.join(FILES_DIR, path.basename(submission.fileUrl));
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }

    res.json({ success: true, message: "Submission deleted successfully" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: "Unable to delete this submission. Please try again." });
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
