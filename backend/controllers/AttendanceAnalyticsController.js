// Phase 4: a new, self-contained analytics rollup for one teacher across
// all their courses/sessions/students. Nothing here modifies or is
// imported by the existing attendance join/leave/roster/report code — it
// only reads the same Attendance/ClassSession/Course/Enrollment
// collections those already use, and does the aggregation itself so the
// dashboard isn't making dozens of small requests.

const Course = require("../models/Course/course");
const ClassSession = require("../models/ClassSession");
const Attendance = require("../models/Attendance");
const Enrollment = require("../models/Enrollment/enrollment");
const {
  buildPerStudentCourseStats,
  statusCountsFromAttendanceRows,
  absentCountFromPerStudentStats,
} = require("../utils/attendanceSummary");

const AT_RISK_THRESHOLD = 75;

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function monthKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// A simple Sunday-start week bucket for the trend chart — not calendar-
// standard ISO 8601 weeks, just consistent enough to group by.
function weekKey(date) {
  const d = new Date(date);
  const firstDayOfYear = new Date(d.getFullYear(), 0, 1);
  const pastDaysOfYear = (d - firstDayOfYear) / 86400000;
  const week = Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, "0")}`;
}

const emptyAnalytics = (filterOptions) => ({
  summary: {
    totalClasses: 0,
    totalStudents: 0,
    avgAttendancePct: 0,
    presentPct: 0,
    latePct: 0,
    leftEarlyPct: 0,
    avgClassDurationMinutes: 0,
  },
  monthlyTrend: [],
  weeklyAttendance: [],
  statusDistribution: { Present: 0, Late: 0, "Left Early": 0, Absent: 0 },
  topStudents: [],
  atRiskStudents: [],
  filterOptions,
});

// =================================
// GET /api/attendance-analytics/teacher/:teacherId
// Query: subject, grade, classType, month (YYYY-MM), date (YYYY-MM-DD),
//        startDate, endDate, sessionId
// =================================
const getTeacherAttendanceAnalytics = async (req, res) => {
  try {
    const { teacherId } = req.params;
    const {
      subject,
      grade,
      classType,
      month,
      date,
      startDate,
      endDate,
      sessionId,
    } = req.query;

    if (!teacherId) {
      return res.status(400).json({ success: false, message: "teacherId is required" });
    }

    // Full, unfiltered course list — filter dropdown options are always
    // built from this, not the currently-filtered set, so they never shrink
    // as the teacher narrows things down.
    const allCourses = await Course.find({ teacherId, isActive: true });
    const filterOptions = {
      subjects: [...new Set(allCourses.map((c) => c.subject.trim()))].sort(),
      grades: [...new Set(allCourses.map((c) => c.grade))].sort(),
      classTypes: [...new Set(allCourses.filter((c) => c.classType).map((c) => c.classType))].sort(),
    };

    let courses = allCourses;
    if (subject) {
      const re = new RegExp(`^${escapeRegex(subject.trim())}$`, "i");
      courses = courses.filter((c) => re.test(c.subject));
    }
    if (grade) courses = courses.filter((c) => c.grade === grade);
    if (classType) courses = courses.filter((c) => c.classType === classType);

    const courseIds = courses.map((c) => c._id);

    if (courseIds.length === 0) {
      return res.json({ success: true, data: emptyAnalytics(filterOptions) });
    }

    // A class "counts" once it's Completed — or, for a session that's
    // still technically Scheduled because the lifecycle job that flips
    // it to Completed hasn't run yet, once a student has actually joined
    // it (a real Attendance row exists). Without that second half,
    // filtering precisely enough to pin down one just-happened class
    // (Date + Meeting Start/End Time) could come back empty even though
    // real attendance data already exists for it. Cancelled sessions
    // never count, attendance row or not. Date (a specific day) takes
    // priority over Month (a whole month), which in turn takes priority
    // over the legacy startDate/endDate range — most-specific-wins, same
    // precedence used on the admin attendance endpoint.
    const sessionQuery = { courseId: { $in: courseIds }, status: { $in: ["Completed", "Scheduled"] } };

    if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      sessionQuery.date = { $gte: start, $lt: end };
    } else if (month) {
      const [y, m] = month.split("-").map(Number);
      if (y && m) {
        sessionQuery.date = { $gte: new Date(y, m - 1, 1), $lt: new Date(y, m, 1) };
      }
    } else if (startDate || endDate) {
      sessionQuery.date = {};
      if (startDate) sessionQuery.date.$gte = new Date(startDate);
      if (endDate) sessionQuery.date.$lte = new Date(new Date(endDate).setHours(23, 59, 59, 999));
    }

    let candidateSessions = await ClassSession.find(sessionQuery).sort({ date: 1 });

    // A specific scheduled class, picked from the "Scheduled Class"
    // dropdown (GET /api/sessions/filter) — the frontend passes its
    // sessionId directly rather than start/end times, since exact times
    // are how a session gets uniquely identified in the first place, not
    // something to re-match against here.
    if (sessionId) {
      candidateSessions = candidateSessions.filter((s) => s._id.toString() === sessionId);
    }

    if (candidateSessions.length === 0) {
      return res.json({ success: true, data: emptyAnalytics(filterOptions) });
    }

    // Fetched once here — used both to decide which still-Scheduled
    // candidate sessions actually count (see the comment above) and as
    // the real attendanceRows for every calculation below. A session
    // only survives the filter below without being Completed by having
    // at least one row here, so nothing downstream needs re-fetching.
    const candidateSessionIds = candidateSessions.map((s) => s._id);
    const attendanceRows = await Attendance.find({ sessionId: { $in: candidateSessionIds } });
    const sessionIdsWithAttendance = new Set(attendanceRows.map((r) => r.sessionId.toString()));

    const sessions = candidateSessions.filter(
      (s) => s.status === "Completed" || sessionIdsWithAttendance.has(s._id.toString())
    );
    const sessionIds = sessions.map((s) => s._id);

    if (sessionIds.length === 0) {
      return res.json({ success: true, data: emptyAnalytics(filterOptions) });
    }

    const sessionById = Object.fromEntries(sessions.map((s) => [s._id.toString(), s]));

    // Actively-enrolled students across the in-scope courses — the real
    // denominator for attendance %, so a student who never joined a single
    // class still correctly shows 0% instead of being invisible (Attendance
    // rows only ever exist for students who actually joined at least once).
    const enrollments = await Enrollment.find({
      courseId: { $in: courseIds },
      status: "Active",
    }).populate("studentId", "name");

    const studentsByCourse = {}; // courseId -> Map(studentId -> { name })
    enrollments
      .filter((e) => e.studentId)
      .forEach((e) => {
        const cId = e.courseId.toString();
        const sId = e.studentId._id.toString();
        if (!studentsByCourse[cId]) studentsByCourse[cId] = new Map();
        studentsByCourse[cId].set(sId, { name: e.studentId.name });
      });

    const sessionCountByCourse = {};
    sessions.forEach((s) => {
      const cId = s.courseId.toString();
      sessionCountByCourse[cId] = (sessionCountByCourse[cId] || 0) + 1;
    });

    // ---- per (course, student) stats from the shared calculation, then
    // merged across every in-scope course a student is enrolled in — a
    // student who never joined a single class still gets a 0% entry here
    // instead of being invisible, since totalPossible is seeded from
    // enrollment, not from Attendance rows. ----
    // courseById supplies start/end times for any session that predates
    // ClassSession storing its own, so the time-based percentage always has
    // a scheduled duration to measure against.
    const perStudentCourseStats = buildPerStudentCourseStats({
      sessions,
      attendanceRows,
      enrolledStudentsByCourse: studentsByCourse,
      courseById: Object.fromEntries(courses.map((c) => [c._id.toString(), c])),
    });

    const mergedByStudent = new Map();
    perStudentCourseStats.forEach((s) => {
      if (!mergedByStudent.has(s.studentId)) {
        mergedByStudent.set(s.studentId, {
          studentId: s.studentId,
          studentName: s.studentName,
          attended: 0,
          totalPossible: 0,
          present: 0,
          late: 0,
          leftEarly: 0,
          lastStatus: null,
          lastJoinedAt: null,
        });
      }
      const m = mergedByStudent.get(s.studentId);
      m.attended += s.attended;
      m.totalPossible += s.totalPossible;
      m.present += s.present;
      m.late += s.late;
      m.leftEarly += s.leftEarly;
      if (!m.lastJoinedAt || (s.lastJoinedAt && s.lastJoinedAt > m.lastJoinedAt)) {
        m.lastJoinedAt = s.lastJoinedAt;
        m.lastStatus = s.lastStatus;
      }
    });

    const studentStats = Array.from(mergedByStudent.values()).map((s) => ({
      studentId: s.studentId,
      studentName: s.studentName,
      attendancePct: s.totalPossible > 0 ? Math.round((s.attended / s.totalPossible) * 100) : 0,
      present: s.present,
      late: s.late,
      leftEarly: s.leftEarly,
      currentStatus: s.lastStatus || "Absent",
    }));

    const topStudents = [...studentStats].sort((a, b) => b.attendancePct - a.attendancePct).slice(0, 10);

    const atRiskStudents = studentStats
      .filter((s) => s.attendancePct < AT_RISK_THRESHOLD)
      .sort((a, b) => a.attendancePct - b.attendancePct);

    // ---- summary ----
    const totalClasses = sessions.length;
    const totalStudents = studentStats.length;
    const avgAttendancePct =
      totalStudents > 0
        ? Math.round(studentStats.reduce((sum, s) => sum + s.attendancePct, 0) / totalStudents)
        : 0;

    const totalAttendanceRows = attendanceRows.length;
    const { present: presentCount, late: lateCount, leftEarly: leftEarlyCount } = statusCountsFromAttendanceRows(attendanceRows);

    const durationsWithValue = attendanceRows.filter((r) => r.durationMinutes != null);
    const avgClassDurationMinutes =
      durationsWithValue.length > 0
        ? Math.round(durationsWithValue.reduce((sum, r) => sum + r.durationMinutes, 0) / durationsWithValue.length)
        : 0;

    const absentInstances = absentCountFromPerStudentStats(perStudentCourseStats);

    // ---- monthly / weekly trend (same "attended / possible" pattern) ----
    const buildTrend = (keyFn) => {
      const buckets = {};
      sessions.forEach((s) => {
        const key = keyFn(s.date);
        if (!buckets[key]) buckets[key] = { attended: 0, possible: 0 };
        buckets[key].possible += studentsByCourse[s.courseId.toString()]?.size || 0;
      });
      attendanceRows.forEach((row) => {
        const session = sessionById[row.sessionId.toString()];
        if (!session) return;
        const key = keyFn(session.date);
        if (buckets[key]) buckets[key].attended += 1;
      });
      return Object.entries(buckets).sort(([a], [b]) => (a < b ? -1 : 1));
    };

    const monthlyTrend = buildTrend(monthKey).map(([key, v]) => ({
      month: key,
      attendancePct: v.possible > 0 ? Math.round((v.attended / v.possible) * 100) : 0,
    }));

    const weeklyAttendance = buildTrend(weekKey).map(([key, v]) => ({
      week: key,
      attendancePct: v.possible > 0 ? Math.round((v.attended / v.possible) * 100) : 0,
    }));

    res.json({
      success: true,
      data: {
        summary: {
          totalClasses,
          totalStudents,
          avgAttendancePct,
          presentPct: totalAttendanceRows > 0 ? Math.round((presentCount / totalAttendanceRows) * 100) : 0,
          latePct: totalAttendanceRows > 0 ? Math.round((lateCount / totalAttendanceRows) * 100) : 0,
          leftEarlyPct: totalAttendanceRows > 0 ? Math.round((leftEarlyCount / totalAttendanceRows) * 100) : 0,
          avgClassDurationMinutes,
        },
        monthlyTrend,
        weeklyAttendance,
        statusDistribution: {
          Present: presentCount,
          Late: lateCount,
          "Left Early": leftEarlyCount,
          Absent: absentInstances,
        },
        topStudents,
        atRiskStudents,
        filterOptions,
      },
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

module.exports = { getTeacherAttendanceAnalytics };
