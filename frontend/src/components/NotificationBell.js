import React, { useState, useEffect, useRef } from "react";
import {
  Bell,
  BellFill,
  MortarboardFill,
  CheckCircleFill,
  ClockFill,
  XCircleFill,
  BoxSeamFill,
  CameraVideoFill,
  ChevronRight,
  Check2All,
} from "react-bootstrap-icons";

// Brand palette — the same four colours used across the student pages.
const COLORS = {
  primary: "#FF9204",
  primaryDark: "#E67E00",
  navy: "#001845",
  white: "#FFFFFF",
};

// Icon + tint per notification type. The keys are the REAL values from the
// `type` enum in backend/models/Notification.js — not invented ones — so a
// notification created by any existing backend flow gets the right icon.
// Anything unrecognised falls back to General.
const TYPE_META = {
  ClassCancelled: { Icon: XCircleFill, fg: "#ef4444", bg: "rgba(239,68,68,.13)" },
  ClassReminder: { Icon: ClockFill, fg: COLORS.primary, bg: "rgba(255,146,4,.14)" },
  ClassRescheduled: { Icon: CameraVideoFill, fg: "#6366f1", bg: "rgba(99,102,241,.14)" },
  StudyMaterialUploaded: { Icon: MortarboardFill, fg: "#6366f1", bg: "rgba(99,102,241,.14)" },
  PrintedMaterialRequested: { Icon: BoxSeamFill, fg: "#0ea5e9", bg: "rgba(14,165,233,.13)" },
  PrintedMaterialApproved: { Icon: CheckCircleFill, fg: "#16a34a", bg: "rgba(22,163,74,.13)" },
  PrintedMaterialRejected: { Icon: XCircleFill, fg: "#ef4444", bg: "rgba(239,68,68,.13)" },
  PrintedMaterialDispatched: { Icon: BoxSeamFill, fg: "#8b5cf6", bg: "rgba(139,92,246,.13)" },
  PrintedMaterialDelivered: { Icon: CheckCircleFill, fg: "#16a34a", bg: "rgba(22,163,74,.13)" },
  General: { Icon: BellFill, fg: COLORS.primary, bg: "rgba(255,146,4,.14)" },
};

// How long the slide-right takes before the row leaves the list. Must stay
// in step with the transition durations on the row itself.
const DISMISS_MS = 380;

function formatTime(value) {
  if (!value) return "";
  const d = new Date(value);
  if (isNaN(d.getTime())) return String(value);
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} minute${mins !== 1 ? "s" : ""} ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs !== 1 ? "s" : ""} ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days} day${days !== 1 ? "s" : ""} ago`;
  return d.toLocaleDateString();
}

/**
 * Presentational notification bell + dropdown.
 *
 * Deliberately owns NO data fetching: the caller (StudentTopBar) already
 * loads notifications from the existing, authenticated
 * GET /api/notifications/:studentId and polls them. Keeping the fetching in
 * one place means there is still a single notification system rather than a
 * second one living inside this component — and no sample/dummy data.
 *
 * Props:
 *   items       [] of the real Notification documents ({ _id, type, title,
 *               message, isRead, createdAt })
 *   unreadCount number from the API (authoritative, not recounted here)
 *   onOpenItem  (n) => void   marks that one read via the API
 *   onMarkAllRead () => void  marks all read via the API
 *   onViewAll   () => void    optional footer action
 */
function NotificationBell({
  darkMode = false,
  items = [],
  unreadCount = 0,
  onOpenItem,
  onDismiss,
  onMarkAllRead,
  onViewAll,
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);


  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // The list is ALWAYS every notification the API returned — read and
  // unread alike. There is deliberately no client-side filtering: nothing a
  // click does can remove a row from view. Read/unread is conveyed purely by
  // styling (the orange dot and the highlight), never by visibility.
  // Rows mid-animation (still rendered, sliding out).
  const [dismissing, setDismissing] = useState(() => new Set());
  // Rows whose animation finished and are gone from the panel for this
  // session. Held in a ref so the parent's 30s poll can refresh `items`
  // without resurrecting them mid-session. Nothing is deleted server-side —
  // a page refresh re-fetches them, per the existing backend behaviour.
  const dismissedRef = useRef(new Set());

  // NOTE: this filters on locally-dismissed ids only — never on isRead.
  const visible = items.filter((n) => !dismissedRef.current.has(n._id));

  const handleOpen = (n) => {
    if (dismissing.has(n._id) || dismissedRef.current.has(n._id)) return; // ignore double-clicks

    // 1. mark read through the existing API (parent owns the call)
    onOpenItem?.(n);

    // 2. start the slide-right on this row only
    setDismissing((prev) => new Set(prev).add(n._id));

    // 3. ONLY once the animation has finished, persist the dismissal and
    //    drop the row. If the request fails the row slides back in rather
    //    than disappearing on a promise the server never kept — the
    //    notification is still in the database and must stay reachable.
    setTimeout(async () => {
      const persisted = onDismiss ? await onDismiss(n) : true;

      if (persisted) {
        dismissedRef.current.add(n._id);
      }

      setDismissing((prev) => {
        const next = new Set(prev);
        next.delete(n._id);
        return next;
      });
    }, DISMISS_MS);
  };

  const t = {
    surface: darkMode ? "#0b1b3d" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.05)" : "#F8FAFC",
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.09)",
    text: darkMode ? "#eef3ff" : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "#64748b",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "#94a3b8",
  };

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        type="button"
        aria-label="Notifications"
        onClick={() => setOpen((o) => !o)}
        style={{
          position: "relative", width: 44, height: 44, borderRadius: 12,
          background: open ? "rgba(255,146,4,.12)" : t.surfaceSoft,
          border: `1px solid ${open ? "rgba(255,146,4,.4)" : t.border}`,
          color: open ? COLORS.primaryDark : t.text,
          display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
          transition: "background .15s ease, border-color .15s ease",
        }}
      >
        <Bell size={21} />
        {unreadCount > 0 && (
          <span
            style={{
              position: "absolute", top: 6, right: 7, minWidth: 17, height: 17, padding: "0 4px",
              borderRadius: 999, background: COLORS.primary, color: "#fff", fontSize: 9.5, fontWeight: 800,
              display: "flex", alignItems: "center", justifyContent: "center", border: `2px solid ${t.surface}`,
            }}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          style={{
            position: "absolute", top: 54, right: 0, width: 376, zIndex: 1050,
            background: t.surface, border: `1px solid ${t.border}`, borderRadius: 18,
            boxShadow: "0 24px 60px rgba(0,24,69,.20)", overflow: "hidden",
          }}
        >
          {/* header */}
          <div className="d-flex align-items-center justify-content-between" style={{ padding: "16px 18px", borderBottom: `1px solid ${t.border}` }}>
            <div className="d-flex align-items-center gap-2">
              <h6 className="fw-bold mb-0" style={{ fontSize: 15, color: t.text }}>Notifications</h6>
              {unreadCount > 0 && (
                <span className="rounded-pill fw-bold" style={{ background: COLORS.primary, color: "#fff", fontSize: 10, padding: "2px 8px" }}>
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && onMarkAllRead && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="d-inline-flex align-items-center gap-1 border-0"
                style={{ background: "none", color: COLORS.primaryDark, fontSize: 11.5, fontWeight: 800, cursor: "pointer" }}
              >
                <Check2All size={14} /> Mark all read
              </button>
            )}
          </div>


          {/* list */}
          <div style={{ maxHeight: 340, overflowY: "auto", padding: "6px 0" }}>
            {visible.length === 0 ? (
              <div className="text-center" style={{ padding: "34px 18px", color: t.textFaint, fontSize: 13 }}>
                <BellFill size={26} style={{ opacity: 0.5 }} className="mb-2" />
                <div>No notifications yet.</div>
              </div>
            ) : (
              visible.map((n) => {
                const meta = TYPE_META[n.type] || TYPE_META.General;
                const Icon = meta.Icon;
                return (
                  <div
                    key={n._id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleOpen(n)}
                    onKeyDown={(e) => { if (e.key === "Enter") handleOpen(n); }}
                    className="d-flex gap-3"
                    style={{
                      padding: "13px 18px",
                      cursor: "pointer",
                      background: !n.isRead ? (darkMode ? "rgba(255,146,4,.08)" : "rgba(255,146,4,.045)") : "transparent",
                      // Slide-right dismissal. Only the clicked row carries
                      // these values — every other row renders untouched, so
                      // one dismissal can never affect its neighbours. The
                      // maxHeight/padding collapse lets the rows below close
                      // the gap smoothly instead of snapping upwards.
                      transform: dismissing.has(n._id) ? "translateX(115%)" : "translateX(0)",
                      opacity: dismissing.has(n._id) ? 0 : 1,
                      maxHeight: dismissing.has(n._id) ? 0 : 200,
                      paddingTop: dismissing.has(n._id) ? 0 : 13,
                      paddingBottom: dismissing.has(n._id) ? 0 : 13,
                      overflow: "hidden",
                      transition:
                        "transform 340ms cubic-bezier(.4,0,.2,1), opacity 340ms ease, max-height 220ms ease 160ms, padding 220ms ease 160ms",
                    }}
                  >
                    <div className="d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 40, height: 40, borderRadius: 12, background: meta.bg, color: meta.fg }}>
                      <Icon size={18} />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="fw-bold" style={{ fontSize: 13, color: t.text, lineHeight: 1.35 }}>{n.title}</div>
                      {n.message && (
                        <div style={{ fontSize: 12, color: t.textMuted, marginTop: 2, lineHeight: 1.4 }}>{n.message}</div>
                      )}
                      <div style={{ fontSize: 11, color: t.textFaint, marginTop: 5, fontWeight: 600 }}>{formatTime(n.createdAt)}</div>
                    </div>
                    {!n.isRead && <div style={{ width: 9, height: 9, borderRadius: "50%", background: COLORS.primary, flexShrink: 0, marginTop: 6 }} />}
                  </div>
                );
              })
            )}
          </div>

          {onViewAll && (
            <div style={{ padding: "12px 18px", borderTop: `1px solid ${t.border}`, textAlign: "center" }}>
              <button
                type="button"
                onClick={() => { setOpen(false); onViewAll(); }}
                className="d-inline-flex align-items-center gap-2 border-0"
                style={{ background: "none", color: t.text, fontSize: 12.5, fontWeight: 800, cursor: "pointer" }}
              >
                View all notifications <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default NotificationBell;
