const Enrollment = require("../models/Enrollment/enrollment");
const User = require("../models/User");
const ClassSession = require("../models/ClassSession");
const { toDateStr } = require("../utils/timeHelpers");

// GET STUDENT TIMETABLE
// Returns one row per upcoming/relevant ClassSession, not one row per
// enrolled course — a course can have more than one concurrent Scheduled
// session (the regular weekly one + any ad-hoc extra/make-up classes), and
// each needs to show its own real date/time, not a guessed recurring slot.
const getStudentTimetable = async (req, res) => {
  try {
    const { email } = req.params;

    const student = await User.findOne({ email });

    if (!student) {
      return res.status(404).json({
        message: "Student not found",
      });
    }

    // a student's class comes from Enrollment -> Course; Enrollment itself
    // has no teacher/subject/grade/day/time fields of its own
    const enrollments = await Enrollment.find({
      studentId: student._id,
      status: "Active",
    }).populate("courseId");

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const timetable = [];

    for (const enrollment of enrollments) {
      if (!enrollment.courseId) continue;
      const course = enrollment.courseId;

      const sessions = await ClassSession.find({
        courseId: course._id,
        date: { $gte: startOfToday },
        status: { $in: ["Scheduled", "Cancelled"] },
      }).sort({ date: 1 });

      for (const session of sessions) {
        timetable.push({
          courseId: course._id,
          sessionId: session._id,
          sessionStatus: session.status,
          teacher: course.teacherName,
          subject: course.subject,
          grade: course.grade,
          classType: course.classType || null,
          day: session.date.toLocaleDateString("en-US", { weekday: "long" }),
          date: toDateStr(session.date),
          startTime: session.startTime || course.startTime,
          endTime: session.endTime || course.endTime,
          meetingLink: session.meetingLink || course.meetingLink,
          status: enrollment.status,
        });
      }
    }

    res.json(timetable);
  } catch (error) {
    console.log(error);

    res.status(500).json({
      message: error.message,
    });
  }
};

module.exports = {
  getStudentTimetable,
};