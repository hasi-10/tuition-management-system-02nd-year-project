// Course/ClassSession store the calendar date and the HH:MM time
// separately (a recurring weekday + time, not a single datetime), so
// anything checking "has this class started/ended" needs to combine them.
function combineDateAndTime(date, timeStr) {
  const [hours, minutes] = (timeStr || "0:0").split(":").map(Number);
  const combined = new Date(date);
  combined.setHours(hours || 0, minutes || 0, 0, 0);
  return combined;
}

// Formats a Date back to "YYYY-MM-DD" using LOCAL getters — the inverse of
// parseLocalDate below. Session dates are always constructed as local
// midnight (see parseLocalDate/nextDateForDay), so reading them back with
// local getters recovers the same calendar day regardless of the server's
// timezone offset from UTC (unlike .toISOString(), which would shift it).
function toDateStr(d) {
  const date = new Date(d);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// Parses a "YYYY-MM-DD" input string (e.g. from a date picker) into a local
// midnight Date — not UTC midnight like `new Date(dateStr)` would give,
// which could shift the calendar day on a server not running in UTC.
function parseLocalDate(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

module.exports = { combineDateAndTime, toDateStr, parseLocalDate };
