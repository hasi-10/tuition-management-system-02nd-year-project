const express = require("express");
const router = express.Router();

const User = require("../models/User");
const StudentProfile = require("../models/StudentProfile");
const Enrollment = require("../models/Enrollment/enrollment");
const { getStudentPaymentStatus, getPaymentStatusMap } = require("../utils/paymentAccessService");

const getEnrolledSubjects = async (studentId) => {
  const enrollments = await Enrollment.find({ studentId }).populate("courseId");
  const subjects = enrollments.map((e) => e.courseId?.subject).filter(Boolean);
  return [...new Set(subjects)];
};

// ======================================
// GET ALL REGISTERED STUDENTS
// ======================================
router.get("/students", async (req, res) => {
  try {

    const users = await User.find({
      role: "student",
    });

    // One query for every student's payment status instead of one query
    // per student in the loop below — same shared derivation
    // (paymentAccessService.js), just fetched in bulk for a list this size.
    const statusMap = await getPaymentStatusMap();

    const students = [];

    for (const user of users) {

      const profile = await StudentProfile.findOne({
        email: user.email,
      });

      const subjects = await getEnrolledSubjects(user._id);
      const status = statusMap[user._id.toString()] || { status: "Expired", expiryDate: null };

      students.push({
        _id: user._id,
        fullName: profile?.fullName || user.name || "No Name",
        email: user.email,
        phone: profile?.phone || "",
        grade: profile?.grade || "",
        address: profile?.address || "",
        attendance: profile?.attendance ?? 0,
        profileImage: profile?.profileImage || "",
        subjects,
        paymentStatus: status.status,
        paymentExpiryDate: status.expiryDate,
      });

    }

    res.json(students);

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: err.message,
    });

  }
});

// ======================================
// GET SINGLE STUDENT BY ID
// ======================================
router.get("/students/:id", async (req, res) => {
  try {

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        message: "Student not found",
      });
    }

    const profile = await StudentProfile.findOne({
      email: user.email,
    });

    const [paymentStatus, subjects] = await Promise.all([
      getStudentPaymentStatus({ studentId: user._id.toString() }),
      getEnrolledSubjects(user._id),
    ]);

    res.json({
      _id: user._id,
      fullName: profile?.fullName || user.name,
      email: user.email,
      phone: profile?.phone || "",
      grade: profile?.grade || "",
      address: profile?.address || "",
      attendance: profile?.attendance ?? 0,
      profileImage: profile?.profileImage || "",
      subjects,
      paymentStatus: paymentStatus.status,
      paymentExpiryDate: paymentStatus.expiryDate,
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: err.message,
    });

  }
});

// ======================================
// UPDATE STUDENT PROFILE (address / attendance)
// ======================================
router.put("/students/:id", async (req, res) => {
  try {

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        message: "Student not found",
      });
    }

    let profile = await StudentProfile.findOne({ email: user.email });

    if (!profile) {
      profile = new StudentProfile({
        userId: user._id,
        fullName: user.name,
        email: user.email,
      });
    }

    if (req.body.address !== undefined) profile.address = req.body.address;
    if (req.body.attendance !== undefined) profile.attendance = req.body.attendance;

    await profile.save();

    res.json({ success: true, profile });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: err.message,
    });

  }
});

// ======================================
// DELETE STUDENT
// ======================================
router.delete("/students/:id", async (req, res) => {
  try {

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        message: "Student not found",
      });
    }

    await StudentProfile.deleteOne({ email: user.email });
    await User.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: "Student deleted successfully",
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: err.message,
    });

  }
});

module.exports = router;
