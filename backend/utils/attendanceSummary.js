// Single source of truth for "attendance measured against everyone who
// was expected to attend a class" — enrolled students minus who actually
// attended, never just whoever happens to have an Attendance row. Used by
// both the Teacher Attendance Analytics endpoint (AttendanceAnalyticsController.js)
// and the Admin Attendance Management endpoint (AdminAttendanceController.js)
// so their numbers can never drift apart.
//
// Pure read-side aggregation only, over data the caller has already
// fetched — this module never queries the database, never creates/edits/
// deletes an Attendance document, and has nothing to do with the actual
// join/leave/reconnect recording logic in SessionController.js /
// utils/attendanceHistory.js. It exists purely to compute numbers from
// what's already there.

const { sessionWindow, sessionRatio } = require("./attendanceDuration");

// One entry per (course, enrolled student) — the finest-grained shape,
// since a student's course/subject/grade context (needed by Admin's
// per-course Low Attendance list) only exists at this granularity.
// Callers that want a single number per student merged across every
// course they're enrolled in (Teacher's Top Students / Students At Risk)
// reduce this further themselves — that's reshaping for display, not
// recalculating anything.
//
// @param sessions - in-scope ClassSession docs (already filtered to
//   whatever Teacher/Subject/Grade/Class Type/Date/Scheduled Class the
//   caller resolved)
// @param attendanceRows - Attendance docs for those sessions (studentId
//   may be a populated doc or a bare ObjectId — both are handled)
// @param enrolledStudentsByCourse - courseId(string) ->
//   Map(studentId(string) -> { name, email? }) of actively-enrolled
//   students for that course
// @returns Array<{ studentId, studentName, studentEmail, courseId,
//   attended, totalPossible, present, late, leftEarly, lastStatus,
//   lastJoinedAt, attendancePct }>
function buildPerStudentCourseStats({ sessions, attendanceRows, enrolledStudentsByCourse, courseById = {} }) {
  const sessionCountByCourse = {};
  sessions.forEach((s) => {
    const cId = s.courseId.toString();
    sessionCountByCourse[cId] = (sessionCountByCourse[cId] || 0) + 1;
  });

  // Scheduled window per session, resolved once — attendancePct below is a
  // proportion of time attended, so every row needs its session's duration.
  const windowBySession = {};
  sessions.forEach((s) => {
    windowBySession[s._id.toString()] = sessionWindow(s, courseById[s.courseId.toString()] || null);
  });

  const statsByKey = new Map(); // `${courseId}_${studentId}` -> stat object

  Object.entries(enrolledStudentsByCourse).forEach(([courseId, roster]) => {
    const totalForCourse = sessionCountByCourse[courseId] || 0;
    roster.forEach((studentInfo, studentId) => {
      statsByKey.set(`${courseId}_${studentId}`, {
        studentId,
        studentName: studentInfo?.name || "Unknown",
        studentEmail: studentInfo?.email || "",
        courseId,
        attended: 0,
        // Sum of per-session time ratios; the numerator behind attendancePct.
        attendedRatio: 0,
        totalPossible: totalForCourse,
        present: 0,
        late: 0,
        leftEarly: 0,
        lastStatus: null,
        lastJoinedAt: null,
      });
    });
  });

  const sessionCourseById = Object.fromEntries(sessions.map((s) => [s._id.toString(), s.courseId.toString()]));

  attendanceRows.forEach((row) => {
    const courseId = sessionCourseById[row.sessionId.toString()];
    if (!courseId) return; // session out of scope

    const studentIdStr = row.studentId && row.studentId._id ? row.studentId._id.toString() : row.studentId.toString();
    const stat = statsByKey.get(`${courseId}_${studentIdStr}`);
    if (!stat) return; // enrollment no longer active — excluded from scope

    stat.attended += 1;
    // How MUCH of that session they attended, 0..1 — a 2-minute appearance
    // in a 60-minute class adds 0.033 here while still counting as one
    // attended session above.
    stat.attendedRatio += sessionRatio(row, windowBySession[row.sessionId.toString()]);

    if (row.status === "Present") stat.present += 1;
    else if (row.status === "Late") stat.late += 1;
    else if (row.status === "Left Early") stat.leftEarly += 1;

    if (!stat.lastJoinedAt || row.joinedAt > stat.lastJoinedAt) {
      stat.lastJoinedAt = row.joinedAt;
      stat.lastStatus = row.status;
    }
  });

  return Array.from(statsByKey.values()).map((s) => ({
    ...s,
    // Time-based: the mean fraction of each expected session actually
    // attended. Was `attended / totalPossible`, which scored any appearance,
    // however brief, as a whole class.
    attendancePct: s.totalPossible > 0 ? Math.round((s.attendedRatio / s.totalPossible) * 100) : 0,
  }));
}

// Present/Late/Left Early always come straight from real Attendance rows
// — only Absent is ever derived rather than stored.
function statusCountsFromAttendanceRows(attendanceRows) {
  return {
    present: attendanceRows.filter((r) => r.status === "Present").length,
    late: attendanceRows.filter((r) => r.status === "Late").length,
    leftEarly: attendanceRows.filter((r) => r.status === "Left Early").length,
  };
}

// Absent is never a stored status — it's every "enrolled but didn't
// attend" gap, summed from the per-(course,student) stats above. This is
// the one calculation this module exists to fix: absence must be
// measured against everyone who was expected to attend, not just whoever
// has an Attendance row.
function absentCountFromPerStudentStats(perStudentStats) {
  return perStudentStats.reduce((sum, s) => sum + Math.max(0, s.totalPossible - s.attended), 0);
}

module.exports = {
  buildPerStudentCourseStats,
  statusCountsFromAttendanceRows,
  absentCountFromPerStudentStats,
};
