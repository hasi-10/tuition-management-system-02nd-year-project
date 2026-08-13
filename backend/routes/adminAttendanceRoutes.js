const express = require("express");
const router = express.Router();

const { getAdminAttendance } = require("../controllers/AdminAttendanceController");

router.get("/", getAdminAttendance);

module.exports = router;
