const express = require("express");
const router = express.Router();

const Enrollment = require("../../models/Enrollment/enrollment");
const User = require("../../models/User");
const Course = require("../../models/Course/course");
const StudentProfile = require("../../models/StudentProfile");
const { getActiveCourseIdSet } = require("../../utils/paymentAccessService");






// GET ACTIVE COURSES OF STUDENT
router.get("/:email", async (req, res) => {
  try {

    const today = new Date();





    // Auto expire old enrollments
 await Enrollment.updateMany(
  {
    activeUntil: { $lt: today },
    status: "Active",
  },
  {
    $set: {
      status: "Expired",
    },
  }
);





    // Find student
    const student = await User.findOne({
      email: req.params.email,
    });

    if (!student) {
      return res.status(404).json({
        message: "Student not found",
      });
    }

    // Find active enrollments and populate course

// Only the courses the student currently has a valid payment for.
//
// The stored status alone is not sufficient: it only changes when something
// sweeps it, so on the 1st of a month a course whose payment month just
// ended can still read "Active" here. The payment status is computed from
// the clock, so it is right immediately — the sweep above is housekeeping,
// never the thing access depends on.
const allEnrollments = await Enrollment.find({
  studentId: student._id,
}).populate("courseId");

const activeCourseIds = await getActiveCourseIdSet(student._id);

const enrollments = allEnrollments.filter(
  (e) => e.courseId && activeCourseIds.has(String(e.courseId._id))
);






    res.json(enrollments);

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: err.message,
    });

  }
});

// GET ENROLLED TEACHERS OF A STUDENT (Student Dashboard "Teachers" page)
// Enrollment -> populate Course -> populate Teacher
router.get("/student/:studentId", async (req, res) => {
  try {
    const enrollments = await Enrollment.find({
      studentId: req.params.studentId,
      status: "Active",
    }).populate({
      path: "courseId",
      populate: {
        path: "teacherId",
      },
    });

    res.json(enrollments);
  } catch (err) {
    console.log(err);

    res.status(500).json({
      message: err.message,
    });
  }
});

// GET STUDENTS ENROLLED WITH A TEACHER (Teacher Dashboard "My Students" page)
// Course (by teacherId) -> Enrollment -> populate Course + Student
router.get("/teacher/:teacherId", async (req, res) => {
  try {
    const courses = await Course.find({ teacherId: req.params.teacherId });
    const courseIds = courses.map((c) => c._id);

    const enrollments = await Enrollment.find({
      courseId: { $in: courseIds },
      status: "Active",
    })
      .populate("courseId")
      .populate("studentId");

    const studentIds = enrollments.map((e) => e.studentId?._id).filter(Boolean);
    const profiles = await StudentProfile.find({ userId: { $in: studentIds } });
    const profileByUserId = {};
    profiles.forEach((p) => {
      profileByUserId[p.userId.toString()] = p;
    });

    const students = enrollments
      .filter((e) => e.studentId && e.courseId)
      .map((e) => {
        const profile = profileByUserId[e.studentId._id.toString()];
        return {
          id: e._id,
          studentId: e.studentId._id,
          fullName: profile?.fullName || e.studentId.name,
          email: e.studentId.email,
          phone: profile?.phone || e.studentId.phone || "",
          profileImage: profile?.profileImage || "",
          grade: e.courseId.grade,
          classType: e.courseId.classType || null,
          subject: e.courseId.subject,
          joinedDate: e.activeFrom || e.createdAt,
        };
      });

    res.json({ success: true, data: students });
  } catch (err) {
    console.log(err);

    res.status(500).json({
      message: err.message,
    });
  }
});

// EXPIRE A SINGLE ENROLLMENT (teacher "remove student" action). Never
// deletes anything — only marks it Expired, so payment/enrollment history
// is preserved and the student's other enrollments (if any) are untouched.
router.put("/:id/expire", async (req, res) => {
  try {
    const enrollment = await Enrollment.findById(req.params.id);

    if (!enrollment) {
      return res.status(404).json({
        message: "Enrollment not found",
      });
    }

    enrollment.status = "Expired";
    await enrollment.save();

    res.json({
      success: true,
      message: "Enrollment expired",
      enrollment,
    });
  } catch (err) {
    console.log(err);

    res.status(500).json({
      message: err.message,
    });
  }
});

module.exports = router;