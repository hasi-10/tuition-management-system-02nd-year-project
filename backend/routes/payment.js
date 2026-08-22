const express = require("express");

const router = express.Router();

const { requireAuth, requireRole } = require("../middleware/auth");
const { singleFileUpload } = require("../middleware/driveUpload");

const {
  createPaymentIntent,
  savePayment,
  uploadPaymentSlip,
  getStudentCourses,
  getAllPayments,
  getPaymentsByTeacher,
  getPaymentById,
  approvePayment,
  rejectPayment,
  getPaymentStatus,
  getAllPaymentStatuses,
  getStudentCourseStatuses,
} = require("../controllers/PaymentController");

// Bank deposit slips now go to Google Drive (Phase 2), so the bytes are held
// in memory and handed to the Drive service — nothing new is written to
// backend/uploads/. Accepts the same kinds of file the old diskStorage did:
// stored slips in this system are a mix of images and PDFs.
//
// The previous multer.diskStorage block is gone rather than left unused; every
// other route that still writes locally keeps its own middleware.
const uploadSlip = singleFileUpload({
  field: "slip",
  allow: ["image", "pdf"],
  maxSize: 10 * 1024 * 1024,
});

// Create a Stripe PaymentIntent for Credit/Debit Card payments
router.post("/create-payment-intent", createPaymentIntent);

// Save online payment
router.post("/", savePayment);

// Upload bank payment slip
router.post("/upload-slip", uploadSlip, uploadPaymentSlip);

// =========================
// ADMIN ROUTES
// =========================

// Get all payments — every payment record in the system, including student
// names, email addresses and amounts. This was completely unauthenticated:
// anyone could read the lot. Only the Admin Payments page consumes it, so it
// is now admin-only. requireAuth answers 401, requireRole("admin") answers
// 403, matching every other admin-only route here.
router.get("/", requireAuth, requireRole("admin"), getAllPayments);

// Get one payment by ID
router.get("/details/:id", getPaymentById);

// =========================
// TEACHER ROUTES
// =========================

// Get all payments for a teacher
// Requires a real JWT: the controller then checks the :teacherId is the
// caller's own teacher record (admins excepted). Only the Teacher Payment
// page calls this route, so nothing else is affected.
router.get("/teacher/:teacherId", requireAuth, getPaymentsByTeacher);

// Approve payment
router.put("/approve/:id", approvePayment);

// Reject payment
router.put("/reject/:id", rejectPayment);

// =========================
// MONTHLY PAYMENT STATUS INDICATOR
// =========================
// Registered before the "/:email" catch-all below — otherwise Express
// would match "/status-all" as an :email param on that route instead.

// Every student who has payment history, mapped to their current status
// (Admin Students list/filter, Admin Dashboard summary cards, Teacher
// Students table).
router.get("/status-all", getAllPaymentStatuses);

// One student's overall current status (rollup across all their
// courses — kept for any ad-hoc single-student lookup; the Student
// Dashboard itself now uses course-status below instead, since one
// combined badge for the whole student is misleading).
router.get("/status/:studentId", getPaymentStatus);

// One status per course the student has ever paid for — the real source
// of truth (My Courses page cards, Student Dashboard's Payment Summary).
router.get("/course-status/:studentId", getStudentCourseStatuses);

// =========================
// STUDENT ROUTES
// =========================

// Get courses by student email
router.get("/:email", getStudentCourses);

module.exports = router;

