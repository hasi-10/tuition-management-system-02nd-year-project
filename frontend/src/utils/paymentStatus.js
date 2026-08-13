// Monthly Payment Status Indicator — shared display mapping.
//
// The actual status (Active / Expired / Pending Verification / Rejected)
// always comes from the backend's Payment Access Service
// (backend/utils/paymentAccessService.js, via GET /api/payment/status/:id
// and /api/payment/status-all) — nothing here re-derives it. This file
// only maps that already-computed string to the Bootstrap badge classes
// requested, so Student/Teacher/Admin render it identically everywhere.

export const PAYMENT_STATUSES = ["Active", "Expired", "Pending Verification", "Rejected"];

const BADGE_BY_STATUS = {
  Active: { emoji: "🟢", badgeClass: "badge bg-success" },
  Expired: { emoji: "🔴", badgeClass: "badge bg-danger" },
  "Pending Verification": { emoji: "🟠", badgeClass: "badge bg-warning text-dark" },
  Rejected: { emoji: "⚫", badgeClass: "badge bg-secondary" },
};

const FALLBACK = { emoji: "⚪", badgeClass: "badge bg-secondary" };

// { emoji, badgeClass, label } — label already includes the emoji, ready
// to drop straight into a <span className={badgeClass}>{label}</span>.
export function getPaymentStatusBadge(status) {
  const meta = BADGE_BY_STATUS[status] || FALLBACK;
  return { ...meta, label: `${meta.emoji} ${status || "Unknown"}` };
}

// "2026-08-31T23:59:59.999Z" -> "31 Aug 2026", matching the example
// formatting given for both "Valid until" and "Expired on".
export function formatStatusDate(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
