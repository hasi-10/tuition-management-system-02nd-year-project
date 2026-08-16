const express = require("express");
const multer = require("multer");

const router = express.Router();

const { requireAuth, requireRole } = require("../middleware/auth");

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

// Multer Storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "uploads/");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});

const upload = multer({ storage });

// Create a Stripe PaymentIntent for Credit/Debit Card payments
router.post("/create-payment-intent", createPaymentIntent);

// Save online payment
router.post("/", savePayment);

// Upload bank payment slip
router.post(
  "/upload-slip",
 upload.single("slip"),
  uploadPaymentSlip
);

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

