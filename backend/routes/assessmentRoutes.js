const express = require("express");
const router = express.Router();

const requireActivePayment = require("../middleware/requireActivePayment");
const { attachUserIfPresent, pinStudentParam } = require("../middleware/auth");

const {
  createAssessment,
  getAssessmentsForCourse,
  getAssessmentsForTeacher,
  getAllAssessments,
  updateAssessment,
  deleteAssessment,
  getRosterWithMarks,
  saveMarks,
  getStudentAssessmentResults,
} = require("../controllers/AssessmentController");

// Teacher/Admin — create, browse, edit, delete. Not student-facing, left
// ungated (same as every other teacher/admin management route).
router.post("/", createAssessment);
router.get("/course/:courseId", getAssessmentsForCourse);
router.get("/teacher/:teacherId", getAssessmentsForTeacher);
router.get("/", getAllAssessments);
router.put("/:id", updateAssessment);
router.delete("/:id", deleteAssessment);

// Mark Entry — roster + save (teacher/admin only, not student-facing).
router.get("/:id/roster", getRosterWithMarks);
router.post("/:id/marks", saveMarks);

// A student's own assessment results — same monthly-payment gate the
// existing "Results" (quiz submissions) route already uses, so this new
// source of results is protected exactly as consistently as the old one.
router.get(
  "/student/:studentId",
  attachUserIfPresent,
  pinStudentParam("studentId"),
  requireActivePayment((req) => ({ studentId: req.params.studentId })),
  getStudentAssessmentResults
);

module.exports = router;
