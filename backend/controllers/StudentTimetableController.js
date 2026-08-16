const Enrollment = require("../models/Enrollment/enrollment");
const User = require("../models/User");
const ClassSession = require("../models/ClassSession");
const { toDateStr } = require("../utils/timeHelpers");
const { getActiveCourseIdSet } = require("../utils/paymentAccessService");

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
    }).populate("courseId");

    // Enrollment.status alone is NOT enough: it is a stored value that only
    // changes when something sweeps it, so a course whose payment month has
    // ended can still read "Active" here and its classes would keep showing.
    // The payment status is computed from the clock, so it is correct the
    // instant the month ends, with no job having to run first.
    const activeCourseIds = await getActiveCourseIdSet(student._id);

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const timetable = [];

    for (const enrollment of enrollments) {
      if (!enrollment.courseId) continue;
      const course = enrollment.courseId;

      // Only courses the student has currently-paid access to.
      if (!activeCourseIds.has(String(course._id))) continue;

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