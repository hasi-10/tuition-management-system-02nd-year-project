const express = require("express");
const router = express.Router();

const { getStudentDashboard, getTeacherDashboard, getAdminDashboard } = require("../controllers/DashboardController");
const { requireAuth, requireRole, requireSelf } = require("../middleware/auth");

// A student may only ever fetch their own dashboard.
router.get(
  "/student/:studentId",
  requireAuth,
  requireRole("student"),
  requireSelf("studentId"),
  getStudentDashboard
);

// A teacher may only ever fetch their own dashboard — :userId is the
// teacher's User document id (the id embedded in their JWT), matching
// the existing GET /api/teachers/user/:userId convention used elsewhere
// to resolve a Teacher document from a logged-in user.
router.get(
  "/teacher/:userId",
  requireAuth,
  requireRole("teacher"),
  requireSelf("userId"),
  getTeacherDashboard
);

// Admin dashboard is system-wide — no self-check needed, only the role.
router.get("/admin", requireAuth, requireRole("admin"), getAdminDashboard);

module.exports = router;
