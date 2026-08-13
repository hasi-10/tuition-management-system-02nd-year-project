import React, { useState, useEffect } from "react";
import { Bell } from "react-bootstrap-icons";
import API from "../../services/api";
import AdminProfileDropdown from "./AdminProfileDropdown";

// Brand palette — only these four colors are used anywhere in this file.
// Navy is the icon/accent color (bell + unread dot). No black, no gray.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function AdminTopNavbar({ title, subtitle }) {
  const [admin, setAdmin] = useState({
    fullName: "",
    profileImage: "",
  });

  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const email = localStorage.getItem("email");
      const res = await API.get(`/auth/profile/${email}`);
      setAdmin(res.data.data);
    } catch (error) {
      console.log(error);
    }
  };

  // ---- theme tokens (derived only from navy / orange / white / bg) ----
  const t = {
    surface: darkMode ? COLORS.navy : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.08)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
  };

  return (
    <div
      className="px-5 py-3 d-flex justify-content-between align-items-center"
      style={{ background: t.surface, borderBottom: `1px solid ${t.border}` }}
    >
      <div>
        <h4 className="fw-bold mb-0" style={{ color: t.text }}>
          {title}
        </h4>
        <small style={{ color: t.textMuted }}>{subtitle}</small>
      </div>

      <div className="d-flex align-items-center gap-4">
        <div
          className="position-relative d-flex align-items-center justify-content-center rounded-circle"
          style={{ width: "42px", height: "42px", background: t.surfaceSoft, cursor: "pointer" }}
        >
          <Bell size={18} color={COLORS.navy} />
          <span
            className="position-absolute rounded-circle"
            style={{
              width: "9px",
              height: "9px",
              top: "9px",
              right: "10px",
              background: COLORS.primary,
              border: `2px solid ${t.surface}`,
            }}
          />
        </div>

        <AdminProfileDropdown
          fullName={admin.fullName || "Administrator"}
          profileImage={admin.profileImage}
        />
      </div>
    </div>
  );
}

export default AdminTopNavbar;