const express = require("express");
const router = express.Router();

const { getMarksAnalytics } = require("../controllers/MarksAnalyticsController");

// Teacher/Admin "Results & Performance" dashboard — read-only, not
// student-facing, left ungated like every other teacher/admin management
// route in this codebase (assessments, courses, etc.).
router.get("/", getMarksAnalytics);

module.exports = router;
