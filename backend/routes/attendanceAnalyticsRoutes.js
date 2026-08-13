const express = require("express");
const router = express.Router();

const { getTeacherAttendanceAnalytics } = require("../controllers/AttendanceAnalyticsController");

router.get("/teacher/:teacherId", getTeacherAttendanceAnalytics);

module.exports = router;
