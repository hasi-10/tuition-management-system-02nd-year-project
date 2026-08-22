import React, { useState, useEffect, useMemo } from "react";
import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import API from "../../services/api";
import {
  EnvelopeFill,
  TelephoneFill,
  GeoAltFill,
  PersonFill,
  Search,
  ChatLeftTextFill,
  ArrowClockwise,
  MortarboardFill,
  Trash,
} from "react-bootstrap-icons";

// Same four-colour brand palette every other admin page uses.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// Messages submitted through the Home page "Contact Us" form.
//
// READ ONLY BY DESIGN. Admin receives messages here; there is no reply box
// and no send action, and the backend exposes no route that could send one —
// GET /api/contact is the only endpoint this page calls.
function AdminMessages() {
  const darkMode = localStorage.getItem("theme") === "dark";

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState(null);
  // id currently being deleted, so only that row's button shows a busy state
  const [deletingId, setDeletingId] = useState(null);

  const t = {
    page: darkMode ? "#0b1220" : COLORS.bg,
    surface: darkMode ? "#131c2e" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.04)" : "#F8FAFC",
    border: darkMode ? "rgba(255,255,255,0.10)" : "rgba(0,24,69,0.09)",
    borderStrong: darkMode ? "rgba(255,255,255,0.16)" : "rgba(0,24,69,0.14)",
    text: darkMode ? "#eef3ff" : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "#64748b",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "#94a3b8",
  };

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await API.get("/contact");
      setMessages(res.data?.data || []);
    } catch (err) {
      console.log(err);
      setError(
        err.response?.status === 403
          ? "Only an administrator can view contact messages."
          : "Could not load messages. Please try again."
      );
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  // Removes a message the admin has dealt with. Confirmed first because it
  // cannot be undone — a visitor's enquiry only exists here.
  const remove = async (m) => {
    const who = m.name ? `${m.name}'s message` : "this message";
    if (!window.confirm(`Delete ${who}?\n\nThis permanently removes it. This cannot be undone.`)) return;

    setDeletingId(m._id);
    try {
      await API.delete(`/contact/${m._id}`);
      // Drop it locally rather than refetching the whole list.
      setMessages((list) => list.filter((x) => x._id !== m._id));
      if (openId === m._id) setOpenId(null);
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Could not delete this message. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  // One box searching every field a message carries, so an admin can find a
  // sender by name, email, phone or something they wrote.
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter((m) =>
      [m.name, m.email, m.telephone, m.subject, m.teacherName, m.message, m.address]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(q))
    );
  }, [messages, search]);

  const formatDate = (d) =>
    d
      ? new Date(d).toLocaleString(undefined, {
          day: "2-digit", month: "short", year: "numeric",
          hour: "2-digit", minute: "2-digit",
        })
      : "—";

  const initialOf = (name) => (name || "?").trim().charAt(0).toUpperCase();

  const fieldStyle = {
    background: t.surface,
    border: `1px solid ${t.borderStrong}`,
    color: t.text,
  };

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div className="col" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar
            title="Messages"
            subtitle="Messages received through the Home page Contact Us form"
          />

          <div className="container-fluid p-4">
            {/* ---- summary + controls ---- */}
            <div className="d-flex flex-wrap gap-3 align-items-center justify-content-between mb-3">
              <div className="d-flex align-items-center gap-3">
                <div
                  className="d-flex align-items-center justify-content-center rounded-4"
                  style={{ width: 46, height: 46, background: "rgba(255,146,4,0.14)", color: COLORS.primary }}
                >
                  <ChatLeftTextFill size={19} />
                </div>
                <div>
                  <div className="fw-bold" style={{ fontSize: 20, color: t.text }}>
                    {messages.length}
                  </div>
                  <div style={{ fontSize: 12, color: t.textMuted }}>
                    {messages.length === 1 ? "message received" : "messages received"}
                  </div>
                </div>
              </div>

              <div className="d-flex gap-2 align-items-center flex-wrap">
                <div className="position-relative" style={{ minWidth: 280 }}>
                  <Search
                    className="position-absolute"
                    size={14}
                    style={{ top: "50%", left: 16, transform: "translateY(-50%)", color: t.textMuted }}
                  />
                  <input
                    type="text"
                    className="form-control rounded-pill ps-5 py-2"
                    placeholder="Search name, email, phone or message…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{ ...fieldStyle, fontSize: 13.5 }}
                  />
                </div>

                <button
                  className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                  style={{ background: COLORS.navy, color: "#fff", fontSize: 12.5, padding: "9px 18px" }}
                  onClick={load}
                  disabled={loading}
                >
                  <ArrowClockwise size={14} />
                  {loading ? "Loading…" : "Refresh"}
                </button>
              </div>
            </div>

            {/* ---- list ---- */}
            {loading ? (
              <div className="text-center py-5" style={{ color: t.textMuted }}>Loading…</div>
            ) : error ? (
              <div
                className="rounded-4 p-4 text-center"
                style={{ background: t.surface, border: `1px solid ${t.border}`, color: "#ef4444", fontSize: 13.5 }}
              >
                {error}
              </div>
            ) : filtered.length === 0 ? (
              <div
                className="rounded-4 py-5 text-center"
                style={{ background: t.surface, border: `1px solid ${t.border}` }}
              >
                <EnvelopeFill size={34} color={t.textFaint} className="mb-3" />
                <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                  {messages.length === 0 ? "No messages yet" : "No messages match your search"}
                </h6>
                <small style={{ color: t.textMuted }}>
                  {messages.length === 0
                    ? "Messages sent from the Contact Us section of the Home page appear here."
                    : "Try a different name, email or keyword."}
                </small>
              </div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {filtered.map((m) => {
                  const open = openId === m._id;
                  return (
                    <div
                      key={m._id}
                      className="rounded-4 p-4"
                      style={{ background: t.surface, border: `1px solid ${t.border}` }}
                    >
                      <div className="d-flex flex-wrap align-items-start gap-3">
                        <div
                          className="d-flex align-items-center justify-content-center flex-shrink-0 fw-bold"
                          style={{
                            width: 44, height: 44, borderRadius: 14,
                            background: `linear-gradient(135deg, ${COLORS.primary}, #E67E00)`,
                            color: "#fff", fontSize: 17,
                          }}
                        >
                          {initialOf(m.name)}
                        </div>

                        <div className="flex-grow-1" style={{ minWidth: 220 }}>
                          <div className="d-flex flex-wrap align-items-center gap-2">
                            <span className="fw-bold" style={{ fontSize: 14.5, color: t.text }}>
                              {m.name || "Unknown sender"}
                            </span>
                            {m.subject && (
                              <span
                                className="rounded-pill px-3 py-1 fw-bold"
                                style={{ background: "rgba(255,146,4,0.14)", color: "#E67E00", fontSize: 10.5 }}
                              >
                                {m.subject}
                              </span>
                            )}
                          </div>

                          <div className="d-flex flex-wrap gap-3 mt-2" style={{ fontSize: 12, color: t.textMuted }}>
                            {m.email && (
                              <span className="d-flex align-items-center gap-1">
                                <EnvelopeFill size={11} color={COLORS.primary} /> {m.email}
                              </span>
                            )}
                            {m.telephone && (
                              <span className="d-flex align-items-center gap-1">
                                <TelephoneFill size={11} color={COLORS.primary} /> {m.telephone}
                              </span>
                            )}
                            {m.teacherName && (
                              <span className="d-flex align-items-center gap-1">
                                <MortarboardFill size={11} color={COLORS.primary} /> {m.teacherName}
                              </span>
                            )}
                            {m.address && (
                              <span className="d-flex align-items-center gap-1">
                                <GeoAltFill size={11} color={COLORS.primary} /> {m.address}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="text-end flex-shrink-0 d-flex flex-column align-items-end gap-2">
                          <div style={{ fontSize: 11.5, color: t.textFaint, whiteSpace: "nowrap" }}>
                            {formatDate(m.createdAt)}
                          </div>

                          <button
                            className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                            style={{ background: "#ef44441f", color: "#ef4444", fontSize: 11.5, padding: "6px 14px" }}
                            disabled={deletingId === m._id}
                            onClick={() => remove(m)}
                            title="Delete this message"
                          >
                            <Trash size={12} />
                            {deletingId === m._id ? "Deleting…" : "Delete"}
                          </button>
                        </div>
                      </div>

                      {/* the message itself */}
                      <div
                        className="rounded-4 p-3 mt-3"
                        style={{ background: t.surfaceSoft, border: `1px solid ${t.border}` }}
                      >
                        <div
                          style={{
                            fontSize: 13,
                            color: t.text,
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                            ...(open
                              ? {}
                              : {
                                  display: "-webkit-box",
                                  WebkitLineClamp: 3,
                                  WebkitBoxOrient: "vertical",
                                  overflow: "hidden",
                                }),
                          }}
                        >
                          {m.message}
                        </div>

                        {/* Only shown when there is actually more to reveal. */}
                        {(m.message || "").length > 180 && (
                          <button
                            className="btn btn-sm p-0 mt-2 fw-bold border-0"
                            style={{ background: "transparent", color: COLORS.primary, fontSize: 12 }}
                            onClick={() => setOpenId(open ? null : m._id)}
                          >
                            {open ? "Show less" : "Read full message"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Deliberate: this page has no reply or compose action. The
                admin side only receives messages. */}
            <div className="text-center mt-4" style={{ fontSize: 11.5, color: t.textFaint }}>
              <PersonFill size={11} className="me-1" />
              Received messages only — replies are not sent from this page.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminMessages;
