import React, { useState, useEffect } from "react";
import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import API from "../../services/api";
import { TelephoneFill, EnvelopeFill, GeoAltFill, CheckCircleFill, XCircleFill } from "react-bootstrap-icons";

// Same four-colour brand palette every other admin page uses.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// Manages the Contact Us details the public Home page displays.
// Reads/writes the single ContactInfo document through /api/contact-info —
// the PUT is admin-only server-side, so this page is not the only guard.
function AdminContactInfo() {
  const darkMode = localStorage.getItem("theme") === "dark";

  const [form, setForm] = useState({ phones: "", emails: "", addressLines: "", intro: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null); // { ok: bool, text: string }

  useEffect(() => {
    load();
  }, []);

  // The lists are edited as one-per-line text, which is the simplest thing
  // that handles "two phone numbers" without a repeater widget. The
  // controller splits on newlines and drops blanks.
  const load = async () => {
    setLoading(true);
    try {
      const res = await API.get("/contact-info");
      const d = res.data?.data || {};
      setForm({
        phones: (d.phones || []).join("\n"),
        emails: (d.emails || []).join("\n"),
        addressLines: (d.addressLines || []).join("\n"),
        intro: d.intro || "",
      });
    } catch (err) {
      console.log(err);
      setMessage({ ok: false, text: "Could not load the contact information." });
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await API.put("/contact-info", form);
      setMessage({ ok: true, text: "Saved. The Home page now shows these details." });
      await load();
    } catch (err) {
      console.log(err);
      setMessage({
        ok: false,
        text: err.response?.data?.message || "Could not save the contact information.",
      });
    } finally {
      setSaving(false);
    }
  };

  const t = {
    page: darkMode ? COLORS.navy : COLORS.bg,
    surface: darkMode ? "rgba(255,255,255,0.06)" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.04)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
  };

  const field = {
    width: "100%",
    fontSize: 13.5,
    color: t.text,
    background: t.surfaceSoft,
    border: `1px solid ${t.border}`,
    borderRadius: 13,
    padding: "11px 14px",
    outline: "none",
    resize: "vertical",
  };

  // A plain function returning JSX, NOT a nested component: a component
  // declared inside the render body gets a new identity every render, so
  // React would remount the textarea and it would lose focus after each
  // keystroke. Called as block({...}) below, which inlines the JSX instead.
  const block = ({ icon: Icon, label, hint, name, rows }) => (
    <div className="col-md-6" key={name}>
      <label className="fw-bold d-flex align-items-center gap-2 mb-2" style={{ fontSize: 12.5, color: t.text }}>
        <Icon size={13} color={COLORS.primary} /> {label}
      </label>
      <textarea
        rows={rows}
        style={field}
        value={form[name]}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
      />
      <small style={{ fontSize: 11, color: t.textMuted }}>{hint}</small>
    </div>
  );

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />
        <div className="col-lg-9 col-xl-10" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Contact Us" subtitle="Manage the contact details shown on the public Home page" />

          <div className="container-fluid p-4">
            {loading ? (
              <div className="text-center py-5" style={{ color: t.textMuted }}>Loading…</div>
            ) : (
              <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <h6 className="fw-bold mb-1" style={{ fontSize: 15, color: t.text }}>Contact Us details</h6>
                <p style={{ fontSize: 12.5, color: t.textMuted }} className="mb-4">
                  These appear in the Contact Us section of the Home page. Put each phone number,
                  email address or address line on its own line.
                </p>

                <div className="row g-3">
                  {block({ icon: TelephoneFill, label: "Phone numbers", name: "phones", rows: 3, hint: "One per line" })}
                  {block({ icon: EnvelopeFill, label: "Email addresses", name: "emails", rows: 3, hint: "One per line" })}
                  {block({ icon: GeoAltFill, label: "Location / address", name: "addressLines", rows: 3, hint: "One line per row" })}

                  <div className="col-md-6">
                    <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>
                      Intro text
                    </label>
                    <textarea
                      rows={3}
                      style={field}
                      value={form.intro}
                      onChange={(e) => setForm({ ...form, intro: e.target.value })}
                    />
                    <small style={{ fontSize: 11, color: t.textMuted }}>
                      Short line shown above the contact details
                    </small>
                  </div>
                </div>

                {message && (
                  <div
                    className="rounded-3 mt-3 px-3 py-2 d-flex align-items-center gap-2"
                    style={{
                      background: message.ok ? "#10b9811a" : "#ef44441a",
                      color: message.ok ? "#10b981" : "#ef4444",
                      fontSize: 12.5,
                    }}
                  >
                    {message.ok ? <CheckCircleFill size={13} /> : <XCircleFill size={13} />}
                    {message.text}
                  </div>
                )}

                <div className="d-flex gap-2 mt-4">
                  <button
                    className="btn rounded-pill fw-bold px-4"
                    style={{ background: COLORS.primary, color: "#fff", border: "none", fontSize: 13 }}
                    disabled={saving}
                    onClick={save}
                  >
                    {saving ? "Saving…" : "Save changes"}
                  </button>
                  <button
                    className="btn rounded-pill fw-bold px-4"
                    style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}`, fontSize: 13 }}
                    disabled={saving}
                    onClick={load}
                  >
                    Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminContactInfo;
