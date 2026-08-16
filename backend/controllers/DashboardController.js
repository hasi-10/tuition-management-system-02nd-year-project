// Aggregated read-only dashboards for the three roles. Nothing here
// creates/edits/deletes any document — it only reads the same
// collections the rest of the app already writes to, and reuses the
// same status-derivation logic (utils/sessionStatus.js) and attendance
// calculation (AttendanceReportController.computeAttendanceForStudent)
// already used elsewhere, rather than re-deriving either differently.

const mongoose = require("mongoose");
const User = require("../models/User");
const StudentProfile = require("../models/StudentProfile");
const Teacher = require("../models/Teacher/teacher");
const Course = require("../models/Course/course");
const ClassSession = require("../models/ClassSession");
const Attendance = require("../models/Attendance");
const Enrollment = require("../models/Enrollment/enrollment");
const Payment = require("../models/Payment");
const Quiz = require("../models/Quiz");
const Submission = require("../models/Submission");
const Notification = require("../models/Notification");
const { computeAttendanceForStudent } = require("./AttendanceReportController");
const { isSessionLive, getSessionDisplayStatus } = require("../utils/sessionStatus");

// Recent Activities only ever covers the last 7 days.
const ACTIVITY_WINDOW_DAYS = 7;
const ACTIVITY_CUTOFF = () => new Date(Date.now() - ACTIVITY_WINDOW_DAYS * 24 * 60 * 60 * 1000);

// A Mongo ObjectId's first 4 bytes are the creation time, so an id built from
// a date is a valid lower bound for "created on or after that date". Lets the
// cutoff apply to collections that have no createdAt field.
const objectIdFromDate = (date) =>
  mongoose.Types.ObjectId.createFromTime(Math.floor(date.getTime() / 1000));
const { getPaymentStatusMap } = require("../utils/paymentAccessService");

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfTomorrow() {
  const d = startOfToday();
  d.setDate(d.getDate() + 1);
  return d;
}

// "Ended" (the shared util's vocabulary, matching the Online Classes
// pages) is worded "Completed" on the dashboards, per spec — same
// underlying derivation either way.
function dashboardStatusLabel(session) {
  const s = getSessionDisplayStatus(session);
  return s === "Ended" ? "Completed" : s;
}

// =================================
// GET /api/dashboard/student/:studentId
// =================================
const getStudentDashboard = async (req, res) => {
  try {
    const { studentId } = req.params;

    const user = await User.findById(studentId).select("name email role");
    if (!user) {
      return res.status(404).json({ success: false, message: "Student not found." });
    }

    const profileDoc = await StudentProfile.findOne({ userId: studentId });

    const enrollments = await Enrollment.find({ studentId, status: "Active" }).populate("courseId");
    const activeEnrollments = enrollments.filter((e) => e.courseId);
    const courseIds = activeEnrollments.map((e) => e.courseId._id);
    const courseById = Object.fromEntries(activeEnrollments.map((e) => [e.courseId._id.toString(), e.courseId]));

    // ---- My Teachers — unique across every enrolled course ----
    const teacherMap = new Map();
    activeEnrollments.forEach((e) => {
      const c = e.courseId;
      const key = c.teacherId.toString();
      if (!teacherMap.has(key)) {
        teacherMap.set(key, { teacherId: c.teacherId, teacherName: c.teacherName, subject: c.subject });
      }
    });

    // ---- Overall attendance % — reuses the same per-course calculation
    // the existing attendance reports use, summed across every enrolled
    // course rather than averaged-of-averages ----
    let totalPossible = 0;
    let totalAttended = 0;
    for (const courseId of courseIds) {
      const stats = await computeAttendanceForStudent(courseId, studentId);
      totalPossible += stats.totalSessions;
      totalAttended += stats.attendedCount;
    }
    const overallAttendancePct = totalPossible > 0 ? Math.round((totalAttended / totalPossible) * 100) : 0;

    // ---- Today's timetable ----
    const todaysSessions = await ClassSession.find({
      courseId: { $in: courseIds },
      date: { $gte: startOfToday(), $lt: startOfTomorrow() },
      status: { $in: ["Scheduled", "Completed", "Cancelled"] },
    }).sort({ date: 1 });

    const todaysTimetable = todaysSessions
      .filter((s) => courseById[s.courseId.toString()])
      .map((s) => {
        const course = courseById[s.courseId.toString()];
        const startTime = s.startTime || course.startTime;
        const endTime = s.endTime || course.endTime;
        return {
          sessionId: s._id,
          subject: course.subject,
          teacher: course.teacherName,
          grade: course.grade,
          classType: course.classType || null,
          startTime,
          endTime,
          status: dashboardStatusLabel({ status: s.status, date: s.date, startTime, endTime }),
          meetingLink: s.meetingLink || "",
        };
      });

    const liveClasses = todaysTimetable.filter((c) => c.status === "Live").length;

    // ---- Upcoming classes — every not-yet-started Scheduled session from
    // now onward, not just today's remainder, so it's a genuinely
    // different number from "classes today" ----
    const upcomingSessions = await ClassSession.find({
      courseId: { $in: courseIds },
      status: "Scheduled",
      date: { $gte: startOfToday() },
    });
    const upcomingCourseById = courseById;
    const upcomingClasses = upcomingSessions.filter((s) => {
      const course = upcomingCourseById[s.courseId.toString()];
      if (!course) return false;
      return !isSessionLive({
        status: s.status,
        date: s.date,
        startTime: s.startTime || course.startTime,
        endTime: s.endTime || course.endTime,
      });
    }).length;

    // ---- Pending payments ----
    const pendingPayments = await Payment.find({ studentId, status: "Pending" }).sort({ createdAt: -1 });

    // ---- Recent quiz results ----
    const recentSubmissions = await Submission.find({ studentId })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate("quizId", "title totalMarks dueDate");

    // ---- Recent notifications ----
    const recentNotifications = await Notification.find({ studentId }).sort({ createdAt: -1 }).limit(5);

    res.json({
      success: true,
      data: {
        profile: {
          userId: user._id,
          name: profileDoc?.fullName || user.name,
          email: user.email,
          phone: profileDoc?.phone || "",
          grade: profileDoc?.grade || "",
          classType: profileDoc?.classType || null,
          address: profileDoc?.address || "",
          profileImage: profileDoc?.profileImage || "",
        },
        totalEnrolledCourses: activeEnrollments.length,
        // No lesson/study-material completion model exists anywhere in
        // this codebase yet — returned as 0 rather than omitted, per
        // "handle gracefully instead of erroring."
        totalCompletedLessons: 0,
        overallAttendancePct,
        classesToday: todaysTimetable.length,
        liveClasses,
        upcomingClasses,
        todaysTimetable,
        myTeachers: [...teacherMap.values()],
        pendingPayments: {
          count: pendingPayments.length,
          totalAmount: pendingPayments.reduce((sum, p) => sum + (p.amount || 0), 0),
          items: pendingPayments.map((p) => ({
            id: p._id,
            subject: p.subject,
            grade: p.grade,
            classType: p.classType || null,
            amount: p.amount,
            month: p.paymentMonth,
            year: p.paymentYear,
            status: p.status,
          })),
        },
        recentQuizResults: recentSubmissions
          .filter((s) => s.quizId)
          .map((s) => ({
            submissionId: s._id,
            quizTitle: s.quizId.title,
            subject: s.subject,
            grade: s.grade,
            score: s.score,
            totalMarks: s.quizId.totalMarks,
            date: s.createdAt,
          })),
        recentNotifications: recentNotifications.map((n) => ({
          id: n._id,
          type: n.type,
          title: n.title,
          message: n.message,
          isRead: n.isRead,
          date: n.createdAt,
        })),
      },
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET /api/dashboard/teacher/:userId
// =================================
const getTeacherDashboard = async (req, res) => {
  try {
    const { userId } = req.params;

    const teacher = await Teacher.findOne({ userId });
    if (!teacher) {
      return res.status(404).json({ success: false, message: "Teacher not found." });
    }

    const courses = await Course.find({ teacherId: teacher._id, isActive: true });
    const courseIds = courses.map((c) => c._id);
    const courseById = Object.fromEntries(courses.map((c) => [c._id.toString(), c]));

    // ---- total students — unique across every active course ----
    const enrollments = await Enrollment.find({ courseId: { $in: courseIds }, status: "Active" });
    const uniqueStudentIds = new Set(enrollments.map((e) => e.studentId.toString()));
    const enrollmentCountByCourse = {};
    enrollments.forEach((e) => {
      const key = e.courseId.toString();
      enrollmentCountByCourse[key] = (enrollmentCountByCourse[key] || 0) + 1;
    });

    // ---- today's schedule ----
    const todaysSessions = await ClassSession.find({
      courseId: { $in: courseIds },
      date: { $gte: startOfToday(), $lt: startOfTomorrow() },
      status: { $in: ["Scheduled", "Completed", "Cancelled"] },
    }).sort({ date: 1 });

    const todaysSchedule = todaysSessions
      .filter((s) => courseById[s.courseId.toString()])
      .map((s) => {
        const course = courseById[s.courseId.toString()];
        const startTime = s.startTime || course.startTime;
        const endTime = s.endTime || course.endTime;
        return {
          sessionId: s._id,
          subject: course.subject,
          grade: course.grade,
          classType: course.classType || null,
          startTime,
          endTime,
          studentCount: enrollmentCountByCourse[course._id.toString()] || 0,
          liveStatus: dashboardStatusLabel({ status: s.status, date: s.date, startTime, endTime }),
        };
      });

    const liveClasses = todaysSchedule.filter((c) => c.liveStatus === "Live").length;

    const upcomingSessions = await ClassSession.find({
      courseId: { $in: courseIds },
      status: "Scheduled",
      date: { $gte: startOfToday() },
    });
    const upcomingClasses = upcomingSessions.filter((s) => {
      const course = courseById[s.courseId.toString()];
      if (!course) return false;
      return !isSessionLive({
        status: s.status,
        date: s.date,
        startTime: s.startTime || course.startTime,
        endTime: s.endTime || course.endTime,
      });
    }).length;

    // ---- total earnings — Success (card, auto-completed) or Approved
    // (bank slip, admin/teacher-reviewed) payments only; Pending/Rejected
    // never counted as earned. monthlyEarnings is the same filter scoped
    // to the current calendar month, for the dashboard's "This month"
    // card specifically. ----
    const earnedPayments = await Payment.find({
      teacherId: teacher._id,
      status: { $in: ["Success", "Approved"] },
    });
    const totalEarnings = earnedPayments.reduce((sum, p) => sum + (p.amount || 0), 0);

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const monthlyEarnings = earnedPayments
      .filter((p) => p.createdAt >= monthStart)
      .reduce((sum, p) => sum + (p.amount || 0), 0);

    // ---- attendance summary — reuses the same shared calculation the
    // Teacher Attendance Analytics page is built on ----
    const completedSessions = await ClassSession.find({ courseId: { $in: courseIds }, status: "Completed" });
    const completedSessionIds = completedSessions.map((s) => s._id);
    const attendanceRows = completedSessionIds.length
      ? await Attendance.find({ sessionId: { $in: completedSessionIds } })
      : [];
    const presentCount = attendanceRows.filter((r) => r.status === "Present").length;
    const lateCount = attendanceRows.filter((r) => r.status === "Late").length;
    const leftEarlyCount = attendanceRows.filter((r) => r.status === "Left Early").length;

    // ---- recent quiz submissions ----
    const recentSubmissions = await Submission.find({ teacherId: teacher._id })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate("quizId", "title totalMarks");

    // ---- pending student requests — bank-slip payments awaiting this
    // teacher's approval (the one real "student submitted, teacher must
    // act on it" flow that exists — PaymentController.approvePayment/
    // rejectPayment); there is no separate student-to-teacher request
    // model in this codebase ----
    const pendingPaymentApprovals = await Payment.find({ teacherId: teacher._id, status: "Pending" })
      .sort({ createdAt: -1 })
      .limit(5);

    res.json({
      success: true,
      data: {
        profile: {
          teacherId: teacher._id,
          userId: teacher.userId,
          name: teacher.name,
          email: teacher.email,
          phone: teacher.phone,
          subject: teacher.subject,
          profileImage: teacher.profileImage || "",
        },
        totalStudents: uniqueStudentIds.size,
        totalActiveClasses: courses.length,
        todaysSchedule,
        liveClasses,
        upcomingClasses,
        totalEarnings,
        monthlyEarnings,
        attendanceSummary: {
          totalRecords: attendanceRows.length,
          present: presentCount,
          late: lateCount,
          leftEarly: leftEarlyCount,
          presentPct: attendanceRows.length ? Math.round((presentCount / attendanceRows.length) * 100) : 0,
        },
        recentQuizSubmissions: recentSubmissions
          .filter((s) => s.quizId)
          .map((s) => ({
            submissionId: s._id,
            quizTitle: s.quizId.title,
            studentName: s.studentName,
            subject: s.subject,
            grade: s.grade,
            score: s.score,
            totalMarks: s.quizId.totalMarks,
            scorePct: s.quizId.totalMarks > 0 ? Math.round((s.score / s.quizId.totalMarks) * 100) : s.score,
            date: s.createdAt,
          })),
        pendingStudentRequests: pendingPaymentApprovals.map((p) => ({
          paymentId: p._id,
          studentName: `${p.firstName} ${p.lastName || ""}`.trim(),
          subject: p.subject,
          grade: p.grade,
          amount: p.amount,
          month: p.paymentMonth,
          year: p.paymentYear,
        })),
        // No teacher-facing notification model exists in this codebase —
        // Notification.studentId is the only recipient field defined —
        // returned empty rather than fabricated.
        recentNotifications: [],
      },
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET /api/dashboard/admin
// =================================
const getAdminDashboard = async (req, res) => {
  try {
    const [totalStudents, totalTeachers, totalCourses, totalOnlineClasses, totalPayments, pendingPaymentApprovals] =
      await Promise.all([
        User.countDocuments({ role: "student" }),
        Teacher.countDocuments(),
        Course.countDocuments({ isActive: true }),
        ClassSession.countDocuments(),
        Payment.countDocuments(),
        Payment.countDocuments({ status: "Pending" }),
      ]);

    // ---- live / upcoming, system-wide — every still-relevant Scheduled
    // session, not scoped to one teacher ----
    const scheduledSessions = await ClassSession.find({ status: "Scheduled" });
    let liveClasses = 0;
    let upcomingClasses = 0;
    scheduledSessions.forEach((s) => {
      if (isSessionLive({ status: s.status, date: s.date, startTime: s.startTime, endTime: s.endTime })) {
        liveClasses += 1;
      } else if (new Date(s.date) >= startOfToday()) {
        upcomingClasses += 1;
      }
    });

    // ---- Monthly Payment Status Indicator — reuses the same
    // paymentAccessService.js grouping every other surface (Student
    // widget, Teacher/Admin badges) is built on, not a separate count. ----
    const paymentStatusMap = await getPaymentStatusMap();
    const paymentStatusCounts = Object.values(paymentStatusMap).reduce(
      (acc, s) => {
        if (s.status === "Active") acc.activeStudents += 1;
        else if (s.status === "Expired") acc.expiredPayments += 1;
        return acc;
      },
      { activeStudents: 0, expiredPayments: 0 }
    );

    // ---- monthly revenue (this calendar month), from card (Success) or
    // approved bank-slip (Approved) payments only ----
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const monthlyRevenuePayments = await Payment.find({
      status: { $in: ["Success", "Approved"] },
      createdAt: { $gte: monthStart },
    });
    const monthlyRevenue = monthlyRevenuePayments.reduce((sum, p) => sum + (p.amount || 0), 0);

    // ---- charts: last 6 months, oldest to newest ----
    const monthKey = (date) => {
      const d = new Date(date);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    };
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const monthBuckets = [];
    for (let i = 0; i < 6; i += 1) {
      const d = new Date(sixMonthsAgo);
      d.setMonth(d.getMonth() + i);
      monthBuckets.push(monthKey(d));
    }
    const emptyMonthMap = () => Object.fromEntries(monthBuckets.map((m) => [m, 0]));

    const [revenuePayments, allStudents, allTeachers, monthAttendanceRows] = await Promise.all([
      Payment.find({ status: { $in: ["Success", "Approved"] }, createdAt: { $gte: sixMonthsAgo } }),
      User.find({ role: "student" }).select("_id"),
      Teacher.find().select("_id"),
      Attendance.find({ createdAt: { $gte: sixMonthsAgo } }).select("status createdAt"),
    ]);

    const revenueByMonth = emptyMonthMap();
    revenuePayments.forEach((p) => {
      const key = monthKey(p.createdAt);
      if (key in revenueByMonth) revenueByMonth[key] += p.amount || 0;
    });

    // Student/Teacher Growth — User/Teacher have no createdAt field in
    // their schemas, so their creation month is read from the timestamp
    // already embedded in every MongoDB ObjectId rather than adding one.
    const studentGrowthByMonth = emptyMonthMap();
    allStudents.forEach((s) => {
      const key = monthKey(s._id.getTimestamp());
      if (key in studentGrowthByMonth) studentGrowthByMonth[key] += 1;
    });

    const teacherGrowthByMonth = emptyMonthMap();
    allTeachers.forEach((t) => {
      const key = monthKey(t._id.getTimestamp());
      if (key in teacherGrowthByMonth) teacherGrowthByMonth[key] += 1;
    });

    const attendanceByMonth = emptyMonthMap();
    monthAttendanceRows.forEach((a) => {
      const key = monthKey(a.createdAt);
      if (key in attendanceByMonth) attendanceByMonth[key] += 1;
    });

    // ---- payment overview — breakdown by status, all-time ----
    const [pendingCount, successCount, approvedCount, rejectedCount] = await Promise.all([
      Payment.countDocuments({ status: "Pending" }),
      Payment.countDocuments({ status: "Success" }),
      Payment.countDocuments({ status: "Approved" }),
      Payment.countDocuments({ status: "Rejected" }),
    ]);

    // ---- recent activities — merged from every collection that actually
    // records a timestamped, meaningful event. "Class Started" is
    // deliberately not included: Start Class never writes to the
    // database anywhere in this app (confirmed — it's a client-side
    // window.open only), so there is no real event to report.
    //
    // IMPORTANT: there is no "activity" collection. Each entry is DERIVED on
    // the fly from a real Student / Teacher / Payment / Quiz / ClassSession
    // document. So "delete activities older than 7 days" cannot mean deleting
    // records — that would destroy live business data. Instead the 7-day
    // window is applied HERE, in the database queries, so anything older is
    // never fetched or sent. That is a server-side cutoff, not frontend
    // filtering: the API response itself only ever contains the last 7 days. ----
    const [
      recentStudents,
      recentTeachers,
      recentApprovedPayments,
      recentQuizzes,
      recentScheduledSessions,
      recentEndedSessions,
    ] = await Promise.all([
      // Students/teachers have no createdAt, so their age comes from the
      // ObjectId, whose leading 4 bytes ARE the creation timestamp. Comparing
      // _id against an ObjectId built from the cutoff is an indexed query.
      User.find({ role: "student", _id: { $gte: objectIdFromDate(ACTIVITY_CUTOFF()) } }).sort({ _id: -1 }).limit(5),
      Teacher.find({ _id: { $gte: objectIdFromDate(ACTIVITY_CUTOFF()) } }).sort({ _id: -1 }).limit(5),
      Payment.find({ status: "Approved", updatedAt: { $gte: ACTIVITY_CUTOFF() } }).sort({ updatedAt: -1 }).limit(5),
      Quiz.find({ createdAt: { $gte: ACTIVITY_CUTOFF() } }).sort({ createdAt: -1 }).limit(5).select("title subject grade createdAt"),
      ClassSession.find({ createdAt: { $gte: ACTIVITY_CUTOFF() } }).sort({ createdAt: -1 }).limit(5).populate("courseId", "subject grade teacherName"),
      ClassSession.find({ status: "Completed", updatedAt: { $gte: ACTIVITY_CUTOFF() } }).sort({ updatedAt: -1 }).limit(5).populate("courseId", "subject grade teacherName"),
    ]);

    const activities = [
      ...recentStudents.map((s) => ({
        type: "New Student Registered",
        message: `${s.name} registered as a student`,
        date: s._id.getTimestamp(),
      })),
      ...recentTeachers.map((t) => ({
        type: "Teacher Added",
        message: `${t.name} was added as a teacher`,
        date: t._id.getTimestamp(),
      })),
      ...recentApprovedPayments.map((p) => ({
        type: "Payment Approved",
        message: `Payment of Rs. ${p.amount} approved for ${p.firstName} ${p.lastName || ""}`.trim(),
        date: p.updatedAt,
      })),
      ...recentQuizzes.map((q) => ({
        type: "Quiz Published",
        message: `"${q.title}" published for ${q.subject} (${q.grade})`,
        date: q.createdAt,
      })),
      ...recentScheduledSessions.map((s) => ({
        type: "Class Scheduled",
        message: s.courseId ? `${s.courseId.subject} (${s.courseId.grade}) scheduled with ${s.courseId.teacherName}` : "A class was scheduled",
        date: s.createdAt,
      })),
      ...recentEndedSessions.map((s) => ({
        type: "Class Ended",
        message: s.courseId ? `${s.courseId.subject} (${s.courseId.grade}) with ${s.courseId.teacherName} ended` : "A class ended",
        date: s.updatedAt,
      })),
    ]
      .filter((a) => a.date)
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 15);

    res.json({
      success: true,
      data: {
        summary: {
          totalStudents,
          totalTeachers,
          totalCourses,
          totalOnlineClasses,
          liveClasses,
          upcomingClasses,
          totalPayments,
          monthlyRevenue,
          pendingPaymentApprovals,
          activeStudents: paymentStatusCounts.activeStudents,
          expiredPayments: paymentStatusCounts.expiredPayments,
        },
        charts: {
          monthlyRevenue: monthBuckets.map((m) => ({ month: m, amount: revenueByMonth[m] })),
          studentGrowth: monthBuckets.map((m) => ({ month: m, count: studentGrowthByMonth[m] })),
          teacherGrowth: monthBuckets.map((m) => ({ month: m, count: teacherGrowthByMonth[m] })),
          monthlyAttendance: monthBuckets.map((m) => ({ month: m, count: attendanceByMonth[m] })),
          paymentOverview: {
            pending: pendingCount,
            success: successCount,
            approved: approvedCount,
            rejected: rejectedCount,
          },
        },
        recentActivities: activities,
      },
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getStudentDashboard, getTeacherDashboard, getAdminDashboard };
