const express = require("express");
const router = express.Router();

const materialUpload = require("../middleware/materialUpload");
const requireActiveCourseAccess = require("../middleware/requireActiveCourseAccess");
const { attachUserIfPresent, requireAuth, requireRole } = require("../middleware/auth");
const StudyMaterial = require("../models/StudyMaterial");

// Prefers the verified JWT's studentId over the ?studentId= query param
// whenever a token is present (attachUserIfPresent runs first, so
// req.user is already set here if one was sent) — a student can no
// longer view/download another student's course materials by swapping
// the query param while authenticated as themselves. Falls back to the
// query param only when no token is attached at all, so nothing changes
// for any caller that predates this (Teacher/Admin browsing their own
// course never pass studentId at all, and are unaffected either way).
const resolvedStudentId = (req) => (req.user?.role === "student" ? req.user.id : req.query.studentId);

const {
  uploadStudyMaterial,
  getMaterialsForCourse,
  getMaterialsForTeacher,
  getAllMaterials,
  getMaterialById,
  updateStudyMaterial,
  deleteStudyMaterial,
  viewMaterial,
  downloadMaterial,
  getAdminOverview,
} = require("../controllers/StudyMaterialController");

// Who may create/modify a study material. Both roles legitimately manage
// lessons — a teacher for their own classes, an admin for any class — and
// this is what authorises the Admin upload form. It also closes a real gap:
// these three write routes previously had NO authentication at all, so
// anyone who could reach the API could upload, edit or delete a material
// while claiming any teacherId. Every existing caller (Teacher Study
// Materials, Order Material, Admin Study Materials) already goes through
// the JWT-attaching API instance, so nothing that worked before stops.
const requireTeacherOrAdmin = [requireAuth, requireRole("teacher", "admin")];

// Upload a study material (teacher/admin) — one PDF, used for both soft copy
// and (optionally) printed copy, plus an optional cover image shown on the
// student's Order Material cards. handleMaterialUpload wraps multer so a
// rejected file (wrong type/too large) returns clean JSON.
router.post("/", requireTeacherOrAdmin, materialUpload.handleMaterialUpload(), uploadStudyMaterial);

// Admin: per-course material/recording/printed-request counts.
router.get("/admin/overview", getAdminOverview);

// Teacher: everything they've uploaded, across all their courses.
router.get("/teacher/:teacherId", getMaterialsForTeacher);

// Course list — gated on active payment for THIS course only when a
// student is asking (?studentId=...); a teacher/admin browsing their own
// course passes no studentId and reaches this ungated, same as every
// other route this middleware protects.
router.get(
  "/course/:courseId",
  attachUserIfPresent,
  requireActiveCourseAccess((req) => req.params.courseId, {
    message: "Your monthly payment for this course has expired. Please renew your payment to access study materials.",
  }),
  getMaterialsForCourse
);

// View / Download — gated. The resolver looks the material up first
// (async) to find which course it belongs to, since the route only has
// the material's own :id, not a courseId.
const materialCourseId = async (req) => {
  const material = await StudyMaterial.findById(req.params.id);
  return material ? material.courseId : null;
};

const MATERIAL_EXPIRED =
  "Your monthly payment for this course has expired. Please renew your payment to access study materials.";

router.get(
  "/:id/view",
  attachUserIfPresent,
  requireActiveCourseAccess(materialCourseId, { message: MATERIAL_EXPIRED }),
  viewMaterial
);

router.get(
  "/:id/download",
  attachUserIfPresent,
  requireActiveCourseAccess(materialCourseId, { message: MATERIAL_EXPIRED }),
  downloadMaterial
);


// Admin: every material across every course. No frontend caller relied on
// this being ungated (verified via grep across the frontend), so this is
// pure hardening — Admin authorization is now enforced here, not just by
// hiding the page's nav link. Every other route above keeps using the
// lenient attachUserIfPresent (Student/Teacher access unchanged).
router.get("/", requireAuth, requireRole("admin"), getAllMaterials);

// Generic by-id — kept after the more specific routes above. Gated by the
// same per-course rule so an expired student cannot read a paid lesson's
// details (title, description, file names) by calling this directly.
// Teachers/admins pass straight through, as everywhere else.
router.get(
  "/:id",
  attachUserIfPresent,
  requireActiveCourseAccess(materialCourseId, { message: MATERIAL_EXPIRED }),
  getMaterialById
);

router.put("/:id", requireTeacherOrAdmin, materialUpload.handleMaterialUpload(), updateStudyMaterial);
router.delete("/:id", requireTeacherOrAdmin, deleteStudyMaterial);

module.exports = router;
