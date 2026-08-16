const express = require("express");
const router = express.Router();

const materialUpload = require("../middleware/materialUpload");
const requireActiveCourseAccess = require("../middleware/requireActiveCourseAccess");
const { requireAuth, requireRole } = require("../middleware/auth");
const {
  uploadSubmission,
  getMySubmissions,
  getSubmissionsForTeacher,
  getAllSubmissions,
  viewSubmission,
  downloadSubmission,
  deleteSubmission,
} = require("../controllers/StudentMaterialSubmissionController");

// Handwritten-work PDF submissions — a brand-new route (no existing
// endpoint could supply this), but reuses the existing materialUpload
// middleware (PDF-only, 25MB) and the existing requireAuth/requireRole
// pattern already used elsewhere (recording upload, quiz creation).
// Every route here requires a real JWT; nothing trusts a client-supplied
// studentId/teacherId/role.

// Student uploads their own submission. handlePdfUpload wraps multer so a
// rejected file (not a PDF / over 25MB) comes back as clean JSON instead of
// Express's default HTML error page — same wrapper the Study Materials
// upload route already uses.
// Uploading a written answer is paid-course content: gated on an active
// payment for the course being submitted to.
//
// The gate runs AFTER the multipart parser on purpose — courseId arrives as
// a form field, so req.body does not exist until multer has parsed the
// request. Gating before it would read an undefined courseId and, by the
// middleware's pass-through-when-unresolved convention, let everyone in.
router.post(
  "/",
  requireAuth,
  requireRole("student"),
  materialUpload.handlePdfUpload("pdf"),
  requireActiveCourseAccess((req) => req.body?.courseId || null, {
    message: "Your monthly payment for this course has expired. Please renew your payment to upload written answers.",
  }),
  uploadSubmission
);

// Student's own submission history.
router.get("/my", requireAuth, requireRole("student"), getMySubmissions);

// Teacher's own classes' submissions only (teacherId resolved from JWT).
router.get("/teacher", requireAuth, requireRole("teacher"), getSubmissionsForTeacher);

// Admin — every submission.
router.get("/", requireAuth, requireRole("admin"), getAllSubmissions);

// View/download — ownership enforced inside the controller (student: own
// only; teacher: own classes only; admin: any).
router.get("/:id/view", requireAuth, requireRole("student", "teacher", "admin"), viewSubmission);
router.get("/:id/download", requireAuth, requireRole("student", "teacher", "admin"), downloadSubmission);

// Delete — admin only. Removes only this submission's own record/file,
// never the original StudyMaterial it was submitted against.
router.delete("/:id", requireAuth, requireRole("admin"), deleteSubmission);

module.exports = router;
