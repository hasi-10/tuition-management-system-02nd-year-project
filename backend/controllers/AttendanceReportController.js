const ClassSession = require("../models/ClassSession");
const Attendance = require("../models/Attendance");
const Enrollment = require("../models/Enrollment/enrollment");
const Course = require("../models/Course/course");
const { percentageAcrossSessions } = require("../utils/attendanceDuration");

// Percentage is always measured over Completed sessions only — Scheduled
// (hasn't happened yet) and Cancelled (never happened) sessions don't
// count toward the denominator.
//
// It is TIME-BASED: each session contributes the fraction of its scheduled
// duration the student was actually connected for, not a flat 1 for having
// turned up at all. Joining for the last 2 minutes of a 60-minute class
// contributes 0.033, not 1 — which is the bug this replaces.
//
// attendedCount is still returned, unchanged, as the count of sessions the
// student attended at all: the Student Dashboard and reports show it as
// "classes attended", which is a genuinely different figure from the
// percentage and is still correct as a count.
async function computeAttendanceForStudent(courseId, studentId) {
  const completedSessions = await ClassSession.find({
    courseId,
    status: "Completed",
  }).select("_id courseId date startTime endTime");

  const totalSessions = completedSessions.length;

  if (totalSessions === 0) {
    return { totalSessions: 0, attendedCount: 0, percentage: 0 };
  }

  const rows = await Attendance.find({
    courseId,
    studentId,
    sessionId: { $in: completedSessions.map((s) => s._id) },
  });

  const bySession = {};
  rows.forEach((r) => {
    bySession[String(r.sessionId)] = r;
  });

  // Only needed for older sessions that never stored their own times.
  const course = await Course.findById(courseId).select("startTime endTime");
  const courseById = course ? { [String(courseId)]: course } : {};

  const { percentage } = percentageAcrossSessions(completedSessions, bySession, courseById);

  return { totalSessions, attendedCount: rows.length, percentage };
}

// =================================
// PER-COURSE REPORT (teacher/admin view — every enrolled student's %)
// =================================
const getCourseAttendanceReport = async (req, res) => {
  try {
    const { courseId } = req.params;

    const enrollments = await Enrollment.find({
      courseId,
      status: "Active",
    }).populate("studentId");

    const report = await Promise.all(
      enrollments
        .filter((e) => e.studentId)
        .map(async (enrollment) => {
          const stats = await computeAttendanceForStudent(courseId, enrollment.studentId._id);

          return {
            studentId: enrollment.studentId._id,
            studentName: enrollment.studentId.name,
            email: enrollment.studentId.email,
            ...stats,
          };
        })
    );

    res.json({
      success: true,
      data: report,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =================================
// PER-STUDENT REPORT (across all their active courses)
// =================================
const getStudentAttendanceReport = async (req, res) => {
  try {
    const { studentId } = req.params;

    const enrollments = await Enrollment.find({
      studentId,
      status: "Active",
    }).populate("courseId");

    const report = await Promise.all(
      enrollments
        .filter((e) => e.courseId)
        .map(async (enrollment) => {
          const course = enrollment.courseId;
          const stats = await computeAttendanceForStudent(course._id, studentId);

          return {
            courseId: course._id,
            subject: course.subject,
            grade: course.grade,
            classType: course.classType || null,
            ...stats,
          };
        })
    );

    res.json({
      success: true,
      data: report,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =================================
// PER-SESSION ATTENDEE COUNT (admin online-classes overview)
// =================================
const getSessionAttendanceCount = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const count = await Attendance.countDocuments({ sessionId });

    res.json({
      success: true,
      count,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =================================
// PER-CLASS ATTENDANCE ROSTER (who attended one session, with times/status)
// =================================
const getClassAttendance = async (req, res) => {
  try {
    const { sessionId } = req.params;

    const records = await Attendance.find({ sessionId })
      .populate("studentId", "name email")
      .sort({ joinedAt: 1 });

    const data = records
      .filter((r) => r.studentId)
      .map((r) => ({
        studentId: r.studentId._id,
        studentName: r.studentId.name,
        joinTime: r.joinedAt,
        leaveTime: r.leftAt,
        durationMinutes: r.durationMinutes,
        status: r.status,
        // Additive fields for the reconnect timeline — existing consumers
        // reading only the fields above are unaffected.
        reconnectCount: r.reconnectCount || 0,
        attendanceHistory: (r.attendanceHistory || []).map((h) => ({
          joinTime: h.joinTime,
          leaveTime: h.leaveTime,
          durationMinutes: h.durationMinutes,
        })),
      }));

    res.json({
      success: true,
      data,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

module.exports = {
  getCourseAttendanceReport,
  getStudentAttendanceReport,
  getSessionAttendanceCount,
  getClassAttendance,
  // Additive export — the function itself is untouched, just also made
  // available to controllers/DashboardController.js so the Student
  // dashboard's "Overall Attendance %" reuses the exact same calculation
  // instead of a second copy of it.
  computeAttendanceForStudent,
};
