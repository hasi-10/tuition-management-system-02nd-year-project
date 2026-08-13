const express = require("express");
const router = express.Router();

const requireActiveCourseAccess = require("../middleware/requireActiveCourseAccess");
const StudyMaterial = require("../models/StudyMaterial");

const {
  createRequest,
  getRequestsForStudent,
  getRequestsForTeacher,
  getAllRequests,
  approveRequest,
  rejectRequest,
  updateRequestStatus,
} = require("../controllers/MaterialRequestController");

// Request a printed copy (student) — gated the same way View/Download
// are: active payment required for the course the material belongs to.
router.post(
  "/",
  requireActiveCourseAccess(async (req) => {
    const { studyMaterialId, studentId } = req.body;
    if (!studentId || !studyMaterialId) return null;
    const material = await StudyMaterial.findById(studyMaterialId);
    return material ? { studentId, courseId: material.courseId } : null;
  }),
  createRequest
);

router.get("/student/:studentId", getRequestsForStudent);
router.get("/teacher/:teacherId", getRequestsForTeacher);
router.get("/", getAllRequests);

router.put("/:id/approve", approveRequest);
router.put("/:id/reject", rejectRequest);
router.put("/:id/status", updateRequestStatus);

module.exports = router;
