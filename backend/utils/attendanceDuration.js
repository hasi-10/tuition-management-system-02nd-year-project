// Time-based attendance maths — the single source of truth for "how much of
// this class did the student actually attend".
//
// WHY THIS EXISTS
// Attendance percentage used to be `rows / sessions`: having an Attendance
// row at all counted as a fully attended class. A student who joined for the
// last 2 minutes of a 60-minute class scored 100%, because presence was
// binary and the durations the model already records (durationMinutes and the
// per-join attendanceHistory segments) were never read.
//
// Everything here is pure arithmetic over documents the caller already
// fetched. It never queries, never writes, and never touches the join/leave
// recording flow in SessionController.js / utils/attendanceHistory.js — the
// stored data is correct, it simply was not being used.

const { combineDateAndTime } = require("./timeHelpers");

// The scheduled wall-clock window of one session.
//
// ClassSession stores its own startTime/endTime, falling back to the parent
// Course's recurring slot for older rows that were created without them.
// Returns null when neither supplies a usable window, so callers can fall
// back rather than divide by zero.
function sessionWindow(session, course = null) {
  if (!session) return null;

  const startStr = session.startTime || course?.startTime;
  const endStr = session.endTime || course?.endTime;
  if (!startStr || !endStr) return null;

  const start = combineDateAndTime(session.date, startStr);
  let end = combineDateAndTime(session.date, endStr);

  // A class that runs past midnight (e.g. 22:00-00:30) would otherwise
  // produce a negative duration.
  if (end <= start) end = new Date(end.getTime() + 24 * 60 * 60 * 1000);

  const scheduledMinutes = Math.round((end - start) / 60000);
  if (scheduledMinutes <= 0) return null;

  return { start, end, scheduledMinutes };
}

// Minutes the student was actually present, summed across every join/leave
// cycle and clipped to the scheduled window.
//
// Clipping matters in both directions: joining 10 minutes before the class
// opens must not earn credit, and staying connected long after it ends must
// not push the student past 100%.
//
// A segment with no leaveTime is still open — the student never pressed
// Leave (they closed the tab, or the class ended first). It is credited up to
// the earlier of "now" and the scheduled end, never open-ended.
function attendedMinutes(attendance, window, now = new Date()) {
  if (!attendance || !window) return 0;

  const segments =
    attendance.attendanceHistory && attendance.attendanceHistory.length
      ? attendance.attendanceHistory
      : // Rows written before attendanceHistory existed keep only the flat
        // joinedAt/leftAt pair — treat that as a single segment.
        [{ joinTime: attendance.joinedAt, leaveTime: attendance.leftAt }];

  let total = 0;

  for (const segment of segments) {
    if (!segment || !segment.joinTime) continue;

    const joined = new Date(segment.joinTime);
    const left = segment.leaveTime
      ? new Date(segment.leaveTime)
      : new Date(Math.min(now.getTime(), window.end.getTime()));

    // Clip to the scheduled window.
    const from = joined > window.start ? joined : window.start;
    const to = left < window.end ? left : window.end;

    const minutes = (to - from) / 60000;
    if (minutes > 0) total += minutes;
  }

  return total;
}

// One session's attendance as a 0..1 ratio, clamped.
//
// No Attendance row at all -> 0 (absent). This is what turns the old binary
// present/absent count into a proportion of the class actually attended.
function sessionRatio(attendance, window, now = new Date()) {
  if (!window) {
    // No usable schedule for this session: fall back to the old binary
    // behaviour rather than silently scoring everyone 0.
    return attendance ? 1 : 0;
  }
  if (!attendance) return 0;

  const ratio = attendedMinutes(attendance, window, now) / window.scheduledMinutes;
  return Math.max(0, Math.min(1, ratio));
}

// Percentage across many sessions: the mean of each session's ratio, so one
// fully-attended class and one 50% class average to 75%.
//
// @param sessions          ClassSession docs in scope
// @param attendanceBySession Map/object of sessionId(string) -> Attendance doc
// @param courseById        optional sessionId-independent course lookup for
//                          sessions missing their own start/end times
function percentageAcrossSessions(sessions, attendanceBySession, courseById = {}, now = new Date()) {
  if (!sessions || sessions.length === 0) return { percentage: 0, attendedRatioSum: 0 };

  const get = (id) =>
    attendanceBySession instanceof Map ? attendanceBySession.get(id) : attendanceBySession[id];

  let sum = 0;
  for (const session of sessions) {
    const course = courseById[String(session.courseId)] || null;
    sum += sessionRatio(get(String(session._id)), sessionWindow(session, course), now);
  }

  return {
    attendedRatioSum: sum,
    percentage: Math.round((sum / sessions.length) * 100),
  };
}

module.exports = {
  sessionWindow,
  attendedMinutes,
  sessionRatio,
  percentageAcrossSessions,
};
