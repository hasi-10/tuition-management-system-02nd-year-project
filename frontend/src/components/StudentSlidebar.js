import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  HouseDoorFill,
  Book,
  Calendar3,
  CalendarCheckFill,
  CreditCard,
  FileText,
  Folder,
  Gear,
  BoxArrowRight,
  PersonVideo,
  ChevronLeft,
  ChevronRight,
  TrophyFill,
  BookHalf,
  ChatLeftTextFill,
  BoxSeam,
} from "react-bootstrap-icons";
import logo from "../assets/image-removebg-preview.png";

function StudentSidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false); // click to toggle, not hover

  const isActive = (path) => location.pathname === path;

  // ================= UI TOKENS (O'Guru brand) =================
  const C = {
    navy: "#001845",
    orange: "#FF9204",
    orangeDeep: "#d97600",
    light: "#F8FAFC",
    white: "#FFFFFF",
    slateLight: "#8b94a8",
  };

  const COLLAPSED_W = 76;
  const EXPANDED_W = 252;
  const width = collapsed ? COLLAPSED_W : EXPANDED_W;

  const GROUPS = [
    {
      label: "Navigation",
      items: [
        { key: "dashboard", label: "Dashboard", Icon: HouseDoorFill, activePath: "/studentdashboard", onClick: () => navigate("/studentdashboard") },
        { key: "courses", label: "My Classes", Icon: Book, activePath: "/mycourses", onClick: () => navigate("/mycourses") },
        { key: "timetable", label: "Timetable", Icon: Calendar3, activePath: "/my-timetable", onClick: () => navigate("/my-timetable") },
        { key: "attendance", label: "Attendance", Icon: CalendarCheckFill, activePath: "/student-attendance", onClick: () => navigate("/student-attendance") },
        { key: "teachers", label: "Teachers", Icon: PersonVideo, activePath: "/student-teachers", onClick: () => navigate("/student-teachers") },
      ],
    },
    {
      label: "Account",
      items: [
        { key: "payment", label: "Payment", Icon: CreditCard, activePath: "/payment", onClick: () => navigate("/payment") },
        { key: "quiz-results", label: "Quiz Results", Icon: TrophyFill, activePath: "/student-quiz-results", onClick: () => navigate("/student-quiz-results") },
        { key: "results", label: "Exam Results", Icon: FileText, activePath: "/results", onClick: () => navigate("/results") },
        { key: "study-materials", label: "Papers", Icon: BookHalf, activePath: "/student-study-materials", onClick: () => navigate("/student-study-materials") },
        { key: "requests", label: "Requests", Icon: ChatLeftTextFill, activePath: "/student-requests", onClick: () => navigate("/student-requests") },
        { key: "order-material", label: "Order Tutes", Icon: BoxSeam, activePath: "/order-material", onClick: () => navigate("/order-material") },
        { key: "material", label: "Material Tracking", Icon: Folder, activePath: "/material-tracking", onClick: () => navigate("/material-tracking") },
        { key: "settings", label: "Settings", Icon: Gear, activePath: "/settings", onClick: () => navigate("/settings") },
      ],
    },
  ];

  const navBtnStyle = (active) => ({
    display: "flex",
    alignItems: "center",
    width: "100%",
    border: "none",
    background: active ? "rgba(255,146,4,0.16)" : "transparent",
    borderRadius: 13,
    cursor: "pointer",
    padding: "11px 0",
    marginBottom: 4,
    position: "relative",
    boxShadow: active ? `inset 3px 0 0 0 ${C.orange}` : "inset 3px 0 0 0 transparent",
    transition: "background 0.18s ease",
  });

  const iconSlotStyle = (active) => ({
    width: COLLAPSED_W,
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: active ? C.orange : "rgba(255,255,255,0.72)",
  });

  const labelStyle = {
    fontFamily: "'Inter', sans-serif",
    fontWeight: 600,
    fontSize: 14,
    color: "#fff",
    whiteSpace: "nowrap",
    opacity: collapsed ? 0 : 1,
    transition: "opacity 0.18s ease",
  };

  return (
    <div style={{ width, flexShrink: 0, height: "100vh", position: "sticky", top: 0, alignSelf: "flex-start", transition: "width 0.28s cubic-bezier(0.4, 0, 0.2, 1)" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; }
        .og-sb-item:hover { background: rgba(255,255,255,0.08) !important; }
        .og-sb-logout:hover { background: rgba(255,69,58,0.18) !important; }
        /* Hides the nav list's scrollbar while keeping it scrollable — the
           list still scrolls by wheel, trackpad, touch and keyboard, so no
           item becomes unreachable. Same technique the Admin sidebar
           already used. */
        .og-sb-navgroups { scrollbar-width: none; -ms-overflow-style: none; }
        .og-sb-navgroups::-webkit-scrollbar { display: none; width: 0; height: 0; }
        .og-sb-toggle { background: transparent; border: none; color: rgba(255,255,255,0.55); cursor: pointer; width: 28px; height: 28px; border-radius: 8px; display: flex; align-items: center; justify-content: center; transition: background 0.15s ease, color 0.15s ease; flex-shrink: 0; }
        .og-sb-toggle:hover { background: rgba(255,255,255,0.1); color: #fff; }
      `}</style>

      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          height: "100vh",
          width,
          background: C.navy,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          zIndex: 50,
        }}
      >
        {/* LOGO — same size/position/alignment as Teacher and Admin sidebars */}
        <div style={{ position: "relative", padding: "22px 0", flexShrink: 0 }}>
          <div
            onClick={() => navigate("/")}
            style={{ display: "flex", justifyContent: "center", alignItems: "center", cursor: "pointer" }}
          >
            <img src={logo} alt="logo" style={{ width: 104, height: 104, maxWidth: "100%", objectFit: "contain" }} />
          </div>

          {!collapsed && (
            <button
              className="og-sb-toggle"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)" }}
            >
              <ChevronLeft size={14} />
            </button>
          )}
        </div>

        {collapsed && (
          <div style={{ display: "flex", justifyContent: "center", paddingBottom: 10, flexShrink: 0 }}>
            <button
              className="og-sb-toggle"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}

        {/* NAV GROUPS */}
        <div className="og-sb-navgroups" style={{ flex: 1, overflowY: "auto", overflowX: "hidden", padding: "0 12px" }}>
          {GROUPS.map((group) => (
            <div key={group.label}>
              {group.items.map(({ key, label, Icon, activePath, onClick }) => {
                const active = isActive(activePath);
                return (
                  <button
                    key={key}
                    className="og-sb-item"
                    onClick={onClick}
                    title={collapsed ? label : undefined}
                    style={navBtnStyle(active)}
                  >
                    <span style={iconSlotStyle(active)}>
                      <Icon size={18} />
                    </span>
                    <span style={labelStyle}>{label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* BOTTOM */}
        <div style={{ padding: "10px 12px 20px", flexShrink: 0 }}>
          <button
            className="og-sb-logout"
            title={collapsed ? "Logout" : undefined}
            onClick={() => {
              localStorage.clear();
              navigate("/login");
            }}
            style={{
              ...navBtnStyle(false),
              background: "rgba(255,69,58,0.16)",
            }}
          >
            <span style={{ ...iconSlotStyle(false), color: "#ff453a" }}>
              <BoxArrowRight size={18} />
            </span>
            <span style={{ ...labelStyle, color: "#ff453a" }}>Logout</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default StudentSidebar;