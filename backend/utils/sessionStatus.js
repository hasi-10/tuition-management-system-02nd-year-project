// Backend mirror of frontend/src/utils/sessionStatus.js — identical
// algorithm, so a ClassSession's derived status ("Live"/"Upcoming"/
// "Ended"/"Cancelled") never disagrees between what the browser computes
// (Teacher/Admin Online Classes pages) and what a server-side
// aggregation (the dashboard endpoints) reports. Kept as a separate file
// rather than shared across the Node/browser boundary since there's no
// bundler-shared module setup in this repo — the two copies are meant to
// always be edited together.
//
// ClassSession.status only ever stores "Scheduled" | "Cancelled" |
// "Completed" in the database (see models/ClassSession.js) — "Live" is
// always derived from that plus the clock, never stored. "Start Class"
// never writes to the database at all (confirmed: it's a client-side
// window.open on the meeting link); "End Class" is the only action that
// does (PUT /api/sessions/:id/end -> "Completed").

// @param session - a ClassSession-shaped object: { status, date,
//   startTime, endTime } — pass in whatever startTime/endTime has
//   already been resolved (a session's own, falling back to its
//   course's, same convention used elsewhere in this codebase).
function isSessionLive(session) {
  if (!session) return false;
  if (session.status === "Live" || session.status === "Ongoing") return true;
  if (session.status === "Cancelled" || session.status === "Completed") return false;

  const day = new Date(session.date);
  if (Number.isNaN(day.getTime())) return false;

  const [sh, sm] = String(session.startTime || "").split(":").map(Number);
  const [eh, em] = String(session.endTime || "").split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return false;

  const start = new Date(day);
  start.setHours(sh, sm, 0, 0);
  const end = new Date(day);
  end.setHours(eh, em, 0, 0);

  const now = new Date();
  return now >= start && now <= end;
}

// One combined status string: "Live" | "Upcoming" | "Ended" | "Cancelled".
function getSessionDisplayStatus(session) {
  if (session.status === "Cancelled") return "Cancelled";
  if (isSessionLive(session)) return "Live";
  if (session.status === "Completed") return "Ended";

  // Clock fallback: a session whose scheduled end time has already
  // passed but nobody clicked "End Class" still reads as Ended, not
  // stuck "Upcoming" forever.
  const day = new Date(session.date);
  const [eh, em] = String(session.endTime || "0:0").split(":").map(Number);
  const end = new Date(day);
  end.setHours(eh || 0, em || 0, 0, 0);
  if (!Number.isNaN(end.getTime()) && new Date() > end) return "Ended";

  return "Upcoming";
}

module.exports = { isSessionLive, getSessionDisplayStatus };
