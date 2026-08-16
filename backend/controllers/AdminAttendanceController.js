// Phase 2 (Admin): a single, self-contained aggregated endpoint for the
// Admin Attendance Management page. It only *reads* Course/ClassSession/
// Attendance/Enrollment/Teacher — it never creates, edits, or deletes an
// Attendance row, so the existing Teacher/Student join-leave/attendance
// system is completely untouched by this file.
//
// "Absent" rows are not stored anywhere (see models/Attendance.js's TODO —
// absence is just the lack of a row). This controller synthesizes them at
// read time for every actively-enrolled student who has no Attendance row
// for a Completed session in scope, exactly as that TODO suggests. They
// are never persisted.

const Course = require("../models/Course/course");
const ClassSession = require("../models/ClassSession");
const Attendance = require("../models/Attendance");
const Enrollment = require("../models/Enrollment/enrollment");
const Teacher = require("../models/Teacher/teacher");
const { buildPerStudentCourseStats } = require("../utils/attendanceSummary");

const AT_RISK_THRESHOLD = 75;

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function monthKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

const emptyAnalytics = (filterOptions) => ({
  summary: {
    totalClasses: 0,
    totalRecords: 0,
    avgAttendancePct: 0,
    present: 0,
    late: 0,
    leftEarly: 0,
    absent: 0,
  },
  records: [],
  statusDistribution: { Present: 0, Late: 0, "Left Early": 0, Absent: 0 },
  monthlyTrend: [],
  gradeAttendance: [],
  lowAttendance: [],
  filterOptions,
});

// =================================
// GET /api/admin-attendance
// Query: teacherId, subject, grade, classType, month (YYYY-MM),
//        date (YYYY-MM-DD), startDate, endDate,
//        status (Present|Late|Left Early|Absent), sessionId
// =================================
const getAdminAttendance = async (req, res) => {
  try {
    const {
      teacherId,
      subject,
      grade,
      classType,
      month,
      date,
      startDate,
      endDate,
      status,
      sessionId,
    } = req.query;

    // Full, unfiltered course list — filter dropdown options are always
    // built from this, never from the currently-filtered set, so they
    // never shrink as the admin narrows things down (same convention as
    // the teacher analytics endpoint).
    const allCourses = await Course.find({ isActive: true });

    const teacherMap = new Map();
    allCourses.forEach((c) => {
      const tId = c.teacherId.toString();
      if (!teacherMap.has(tId)) teacherMap.set(tId, c.teacherName);
    });

    const filterOptions = {
      teachers: [...teacherMap.entries()]
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      subjects: [...new Set(allCourses.map((c) => c.subject.trim()))].sort(),
      grades: [...new Set(allCourses.map((c) => c.grade))].sort(),
      classTypes: [...new Set(allCourses.filter((c) => c.classType).map((c) => c.classType))].sort(),
    };

    let courses = allCourses;
    if (teacherId) courses = courses.filter((c) => c.teacherId.toString() === teacherId);
    if (subject) {
      const re = new RegExp(`^${escapeRegex(subject.trim())}$`, "i");
      courses = courses.filter((c) => re.test(c.subject));
    }
    if (grade) courses = courses.filter((c) => c.grade === grade);
    if (classType) courses = courses.filter((c) => c.classType === classType);

    const courseIds = courses.map((c) => c._id);
    const courseById = Object.fromEntries(courses.map((c) => [c._id.toString(), c]));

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
    // precedence used on the teacher attendance analytics endpoint.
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

    let candidateSessions = await ClassSession.find(sessionQuery).sort({ date: -1 });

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
    const attendanceRows = await Attendance.find({ sessionId: { $in: candidateSessionIds } }).populate(
      "studentId",
      "name email"
    );
    const sessionIdsWithAttendance = new Set(attendanceRows.map((r) => r.sessionId.toString()));

    const sessions = candidateSessions.filter(
      (s) => s.status === "Completed" || sessionIdsWithAttendance.has(s._id.toString())
    );
    const sessionIds = sessions.map((s) => s._id);

    if (sessionIds.length === 0) {
      return res.json({ success: true, data: emptyAnalytics(filterOptions) });
    }

    // Actively-enrolled students per course — the denominator for
    // attendance %, and also what lets a student who never joined a single
    // class still show up as an "Absent" row instead of being invisible.
    const enrollments = await Enrollment.find({
      courseId: { $in: courseIds },
      status: "Active",
    }).populate("studentId", "name email");

    const studentsByCourse = {}; // courseId -> Map(studentId -> {name, email})
    enrollments
      .filter((e) => e.studentId)
      .forEach((e) => {
        const cId = e.courseId.toString();
        const sId = e.studentId._id.toString();
        if (!studentsByCourse[cId]) studentsByCourse[cId] = new Map();
        studentsByCourse[cId].set(sId, { name: e.studentId.name, email: e.studentId.email });
      });

    const sessionCountByCourse = {};
    sessions.forEach((s) => {
      const cId = s.courseId.toString();
      sessionCountByCourse[cId] = (sessionCountByCourse[cId] || 0) + 1;
    });

    // teacher email lookup for the "View Details" modal — Course already
    // denormalizes teacherName, but not email.
    const teacherIds = [...new Set(courses.map((c) => c.teacherId.toString()))];
    const teachers = await Teacher.find({ _id: { $in: teacherIds } }, "name email");
    const teacherEmailById = Object.fromEntries(teachers.map((t) => [t._id.toString(), t.email || ""]));

    // ---- build one row per real attendance record, plus a synthesized
    // "Absent" row for every enrolled student a session has no record for ----
    const attendedKeys = new Set(); // `${sessionId}_${studentId}` already covered by a real row

    const rowFor = (session, course, studentId, studentInfo, attendanceDoc) => ({
      attendanceId: attendanceDoc ? attendanceDoc._id : null,
      sessionId: session._id,
      sessionDate: session.date,
      studentId,
      studentName: studentInfo?.name || attendanceDoc?.studentId?.name || "Unknown",
      studentEmail: studentInfo?.email || attendanceDoc?.studentId?.email || "",
      teacherId: course.teacherId,
      teacherName: course.teacherName,
      teacherEmail: teacherEmailById[course.teacherId.toString()] || "",
      subject: course.subject,
      grade: course.grade,
      classType: course.classType || null,
      joinTime: attendanceDoc ? attendanceDoc.joinedAt : null,
      leaveTime: attendanceDoc ? attendanceDoc.leftAt : null,
      durationMinutes: attendanceDoc ? attendanceDoc.durationMinutes : null,
      status: attendanceDoc ? attendanceDoc.status : "Absent",
      reconnectCount: attendanceDoc ? attendanceDoc.reconnectCount || 0 : 0,
      attendanceHistory: attendanceDoc
        ? (attendanceDoc.attendanceHistory || []).map((h) => ({
            joinTime: h.joinTime,
            leaveTime: h.leaveTime,
            durationMinutes: h.durationMinutes,
          }))
        : [],
    });

    const allRows = [];

    attendanceRows.forEach((r) => {
      const session = sessions.find((s) => s._id.toString() === r.sessionId.toString());
      if (!session) return;
      const course = courseById[session.courseId.toString()];
      if (!course) return;
      attendedKeys.add(`${r.sessionId.toString()}_${r.studentId._id.toString()}`);
      allRows.push(rowFor(session, course, r.studentId._id, null, r));
    });

    sessions.forEach((session) => {
      const cId = session.courseId.toString();
      const course = courseById[cId];
      const roster = studentsByCourse[cId];
      if (!course || !roster) return;
      roster.forEach((studentInfo, studentId) => {
        const key = `${session._id.toString()}_${studentId}`;
        if (attendedKeys.has(key)) return;
        allRows.push(rowFor(session, course, studentId, studentInfo, null));
      });
    });

    // ---- status filter: narrows the table + the status-count summary
    // cards only. Structural metrics below (avg %, trend, grade chart,
    // low-attendance list) intentionally stay computed from the full
    // in-scope rows, since "average attendance while excluding a status"
    // isn't a meaningful number. ----
    const filteredRows = status ? allRows.filter((r) => r.status === status) : allRows;

    filteredRows.sort((a, b) => new Date(b.sessionDate) - new Date(a.sessionDate));

    const presentCount = filteredRows.filter((r) => r.status === "Present").length;
    const lateCount = filteredRows.filter((r) => r.status === "Late").length;
    const leftEarlyCount = filteredRows.filter((r) => r.status === "Left Early").length;
    const absentCount = filteredRows.filter((r) => r.status === "Absent").length;

    // ---- per (student, course) attendance % — the basis for both the
    // overall average and the Low Attendance list. Uses the same shared
    // calculation Teacher Attendance Analytics uses (see
    // utils/attendanceSummary.js), so an enrolled student who never
    // joined counts as a 0%-attendance gap here exactly like there —
    // this is deliberately computed from the full in-scope attendanceRows,
    // not the status-filtered filteredRows, since "average attendance
    // while excluding a status" isn't a meaningful number (same rule the
    // structural metrics below already followed before this change). ----
    // courseById supplies start/end times for sessions that predate
    // ClassSession storing its own — the percentage is time-based now.
    const perStudentCourseStats = buildPerStudentCourseStats({
      sessions,
      attendanceRows,
      enrolledStudentsByCourse: studentsByCourse,
      courseById: Object.fromEntries(courses.map((c) => [c._id.toString(), c])),
    });

    const studentCourseStats = perStudentCourseStats.map((s) => {
      const course = courseById[s.courseId];
      return {
        studentId: s.studentId,
        studentName: s.studentName,
        teacherName: course.teacherName,
        subject: course.subject,
        grade: course.grade,
        classType: course.classType || null,
        attendancePct: s.attendancePct,
      };
    });

    const totalStats = studentCourseStats.length;
    const avgAttendancePct =
      totalStats > 0
        ? Math.round(studentCourseStats.reduce((sum, s) => sum + s.attendancePct, 0) / totalStats)
        : 0;

    const lowAttendance = studentCourseStats
      .filter((s) => s.attendancePct < AT_RISK_THRESHOLD)
      .sort((a, b) => a.attendancePct - b.attendancePct);

    // ---- monthly trend (attended / possible, same pattern used across
    // the earlier attendance-analytics phase) ----
    const monthlyBuckets = {};
    sessions.forEach((s) => {
      const key = monthKey(s.date);
      if (!monthlyBuckets[key]) monthlyBuckets[key] = { attended: 0, possible: 0 };
      monthlyBuckets[key].possible += studentsByCourse[s.courseId.toString()]?.size || 0;
    });
    attendanceRows.forEach((r) => {
      const session = sessions.find((s) => s._id.toString() === r.sessionId.toString());
      if (!session) return;
      const key = monthKey(session.date);
      if (monthlyBuckets[key]) monthlyBuckets[key].attended += 1;
    });
    const monthlyTrend = Object.entries(monthlyBuckets)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, v]) => ({
        month: key,
        attendancePct: v.possible > 0 ? Math.round((v.attended / v.possible) * 100) : 0,
      }));

    // ---- attendance by grade ----
    const gradeBuckets = {};
    sessions.forEach((s) => {
      const course = courseById[s.courseId.toString()];
      if (!course) return;
      const key = course.grade;
      if (!gradeBuckets[key]) gradeBuckets[key] = { attended: 0, possible: 0 };
      gradeBuckets[key].possible += studentsByCourse[s.courseId.toString()]?.size || 0;
    });
    attendanceRows.forEach((r) => {
      const session = sessions.find((s) => s._id.toString() === r.sessionId.toString());
      if (!session) return;
      const course = courseById[session.courseId.toString()];
      if (!course) return;
      const key = course.grade;
      if (gradeBuckets[key]) gradeBuckets[key].attended += 1;
    });
    const gradeAttendance = Object.entries(gradeBuckets)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, v]) => ({
        grade: key,
        attendancePct: v.possible > 0 ? Math.round((v.attended / v.possible) * 100) : 0,
      }));

    res.json({
      success: true,
      data: {
        summary: {
          totalClasses: sessions.length,
          totalRecords: filteredRows.length,
          avgAttendancePct,
          present: presentCount,
          late: lateCount,
          leftEarly: leftEarlyCount,
          absent: absentCount,
        },
        records: filteredRows,
        statusDistribution: {
          Present: presentCount,
          Late: lateCount,
          "Left Early": leftEarlyCount,
          Absent: absentCount,
        },
        monthlyTrend,
        gradeAttendance,
        lowAttendance,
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

module.exports = { getAdminAttendance };
