// Shared, single source of truth for deriving a ClassSession's live
// status from ClassSession.status + the current clock. Used by both the
// Teacher Online Classes page (the page this logic was originally
// written for and extracted from — it stays the source of truth for how
// "live" is decided) and the Admin Online Classes monitoring page, so
// the two can never drift out of sync with each other.
//
// ClassSession.status only ever has three real values in the database:
// "Scheduled" | "Cancelled" | "Completed" (see backend/models/ClassSession.js).
// "Live" is never stored — it's always derived here from the scheduled
// time window vs the current clock. "Start Class" itself never writes to
// the database at all (it just opens the meeting link); "End Class" is
// the only action that does (PUT /api/sessions/:id/end -> "Completed").

// @param session - a ClassSession-shaped object: { status, date,
//   startTime, endTime } — callers pass in whatever startTime/endTime
//   they've already resolved (a session's own, falling back to its
//   course's, same convention used elsewhere in the app).
export function isSessionLive(session) {
  if (!session) return false;
  // Legacy/defensive: these enum values have never actually been written
  // by the backend, but treating them as live if they ever do appear
  // costs nothing and matches the original Teacher-page check exactly.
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

// One combined status string covering the four tabs shared by the
// Teacher and Admin Online Classes pages: "Live" | "Upcoming" | "Ended" | "Cancelled".
export function getSessionDisplayStatus(session) {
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
