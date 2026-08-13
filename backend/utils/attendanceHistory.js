// Shared reconnect-tracking math for the Attendance model (attendanceHistory
// + reconnectCount). Used by controllers/SessionController.js's
// joinSession/leaveSession — the real, UI-wired join/leave flow behind
// "Join Online Class" — so a student who leaves and rejoins the same class
// gets a second timeline entry instead of the old join call silently
// no-op'ing (findOneAndUpdate + $setOnInsert never touched an existing row).

const LATE_AFTER_MINUTES = 10;
const LEFT_EARLY_THRESHOLD = 0.7;

// A row saved before attendanceHistory existed has no entries yet —
// reconstruct session 1 from its existing flat fields so it isn't lost.
function ensureHistorySeeded(attendance) {
  if (!attendance.attendanceHistory || attendance.attendanceHistory.length === 0) {
    attendance.attendanceHistory = [
      {
        joinTime: attendance.joinedAt,
        leaveTime: attendance.leftAt || null,
        durationMinutes: attendance.durationMinutes || null,
      },
    ];
  }
}

// Called when a student who already has an Attendance row for this session
// joins again. No-ops if they still have an open (un-left) session — e.g. a
// duplicate click on Join — otherwise appends a new history entry and bumps
// reconnectCount.
function recordRejoin(attendance, now) {
  ensureHistorySeeded(attendance);

  const last = attendance.attendanceHistory[attendance.attendanceHistory.length - 1];
  if (!last.leaveTime) return; // still in a session — nothing to do

  attendance.attendanceHistory.push({ joinTime: now, leaveTime: null, durationMinutes: null });
  attendance.reconnectCount = attendance.attendanceHistory.length - 1;
}

// Closes whichever history entry is currently open and recomputes Final
// Leave / Total Duration / Reconnects. Status is re-derived from the TOTAL
// accumulated duration across every session, not just the latest one, so a
// student who left early, rejoined, and made up the time ends up
// Present/Late again instead of staying stuck at "Left Early".
function recordLeave(attendance, now, { scheduledMinutes = 0, firstJoinLateCutoff = null } = {}) {
  ensureHistorySeeded(attendance);

  const last = attendance.attendanceHistory[attendance.attendanceHistory.length - 1];
  if (!last.leaveTime) {
    last.leaveTime = now;
    last.durationMinutes = Math.max(0, Math.round((now.getTime() - last.joinTime.getTime()) / 60000));
  }
  // else: already closed (e.g. a duplicate leave call) — leave that
  // segment as recorded rather than stomping it with a later timestamp.

  attendance.leftAt = now;
  attendance.reconnectCount = attendance.attendanceHistory.length - 1;
  attendance.durationMinutes = attendance.attendanceHistory.reduce(
    (sum, h) => sum + (h.durationMinutes || 0),
    0
  );

  if (scheduledMinutes > 0) {
    if (attendance.durationMinutes < scheduledMinutes * LEFT_EARLY_THRESHOLD) {
      attendance.status = "Left Early";
    } else if (attendance.status === "Left Early" && firstJoinLateCutoff) {
      const firstJoin = attendance.attendanceHistory[0].joinTime;
      attendance.status = firstJoin <= firstJoinLateCutoff ? "Present" : "Late";
    }
    // otherwise keep the existing status
  }
}

module.exports = {
  LATE_AFTER_MINUTES,
  LEFT_EARLY_THRESHOLD,
  ensureHistorySeeded,
  recordRejoin,
  recordLeave,
};
