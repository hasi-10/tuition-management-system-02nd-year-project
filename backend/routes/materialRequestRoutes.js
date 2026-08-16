const express = require("express");
const router = express.Router();

const requireActiveCourseAccess = require("../middleware/requireActiveCourseAccess");
const { requireAuth, requireRole } = require("../middleware/auth");
const StudyMaterial = require("../models/StudyMaterial");

const {
  createRequest,
  getRequestsForStudent,
  getRequestsForTeacher,
  getAllRequests,
  approveRequest,
  rejectRequest,
  updateRequestStatus,
  deleteRequest,
} = require("../controllers/MaterialRequestController");

// Request a printed copy (student) — gated the same way View/Download
// are: active payment required for the course the material belongs to.
// requireAuth so the gate identifies the student from the verified JWT
// rather than req.body.studentId, which the caller controls.
router.post(
  "/",
  requireAuth,
  requireActiveCourseAccess(async (req) => {
    const material = await StudyMaterial.findById(req.body.studyMaterialId);
    return material ? material.courseId : null;
  }, {
    message: "Your monthly payment for this course has expired. Please renew your payment to request printed materials.",
  }),
  createRequest
);

router.get("/student/:studentId", getRequestsForStudent);
router.get("/teacher/:teacherId", getRequestsForTeacher);
router.get("/", getAllRequests);

// The whole delivery lifecycle is admin-only and now lives on the Admin
// Delivery Tracking page. These three routes previously had NO authentication
// at all — any unauthenticated caller could approve, reject or mark another
// student's parcel delivered. The Teacher tracking page is deliberately
// read-only (see TeacherMaterialTracking.js), so nothing else calls them.
//
// The controllers themselves are untouched: the same status values, the same
// transition rules, and the same student notifications still fire.
router.put("/:id/approve", requireAuth, requireRole("admin"), approveRequest);
router.put("/:id/reject", requireAuth, requireRole("admin"), rejectRequest);
router.put("/:id/status", requireAuth, requireRole("admin"), updateRequestStatus);

// Removing a delivery record is admin-only too, guarded exactly like the
// lifecycle routes above.
router.delete("/:id", requireAuth, requireRole("admin"), deleteRequest);

module.exports = router;
