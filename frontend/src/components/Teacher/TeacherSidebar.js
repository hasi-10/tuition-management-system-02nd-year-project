import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  HouseDoorFill,
  Book,
  People,
  PatchQuestion,
  CameraVideoFill,
  ClipboardCheck,
  BarChartFill,
  Folder,
  CreditCard,
  GraphUp,
  ChatSquareTextFill,
  PersonCircle,
  Gear,
  BoxArrowRight,
  SunFill,
  MoonStarsFill,
  ChevronLeft,
  ChevronRight,
  ClipboardDataFill,
  BookHalf,
  BoxSeam,
} from "react-bootstrap-icons";
import logo from "../../assets/image-removebg-preview.png";

function TeacherSidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [isDark, setIsDark] = useState(
    localStorage.getItem("theme") === "dark"
  );

  const isActive = (path) => location.pathname === path;

  const toggleTheme = () => {
    const next = !isDark;
    localStorage.setItem("theme", next ? "dark" : "light");
    // Every teacher page reads the theme from localStorage once on mount,
    // so reload to make sure the change actually takes effect everywhere.
    window.location.reload();
  };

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
        { key: "dashboard", label: "Dashboard", Icon: HouseDoorFill, activePath: "/teacher-dashboard", onClick: () => navigate("/teacher-dashboard") },
        { key: "classes", label: "My Classes", Icon: Book, activePath: "/teacher-classes", onClick: () => navigate("/teacher-classes") },
        { key: "attendance", label: "Attendance", Icon: ClipboardCheck, activePath: "/teacher/attendance", onClick: () => navigate("/teacher/attendance") },
        { key: "attendance-analytics", label: "Attendance Analytics", Icon: BarChartFill, activePath: "/teacher-attendance-analytics", onClick: () => navigate("/teacher-attendance-analytics") },
        { key: "class-recordings", label: "Class Recordings", Icon: CameraVideoFill, activePath: "/teacher-class-recordings", onClick: () => navigate("/teacher-class-recordings") },
        { key: "students", label: "Students", Icon: People, activePath: "/teacher-students", onClick: () => navigate("/teacher-students") },
        { key: "quizzes", label: "Quizzes", Icon: PatchQuestion, activePath: "/teacher-quizzes", onClick: () => navigate("/teacher-quizzes") },
      ],
    },
    {
      label: "Account",
      items: [
        { key: "order-material", label: "Order Material", Icon: BoxSeam, activePath: "/order-material", onClick: () => navigate("/order-material") },
        { key: "material", label: "Delivery Tracking", Icon: Folder, activePath: "/teacher-material-tracking", onClick: () => navigate("/teacher-material-tracking") },
        { key: "study-materials", label: "Study Materials", Icon: BookHalf, activePath: "/teacher-study-materials", onClick: () => navigate("/teacher-study-materials") },
        { key: "payments", label: "Payments", Icon: CreditCard, activePath: "/teacher-payment", onClick: () => navigate("/teacher-payment") },
        { key: "results", label: "Quiz Results", Icon: GraphUp, activePath: "/teacher-results", onClick: () => navigate("/teacher-results") },
        { key: "assessments", label: "Assessments", Icon: ClipboardDataFill, activePath: "/teacher-assessments", onClick: () => navigate("/teacher-assessments") },
        { key: "requests", label: "Request Management", Icon: ChatSquareTextFill, activePath: "/teacher-requests", onClick: () => navigate("/teacher-requests") },
        { key: "profile", label: "My Details", Icon: PersonCircle, activePath: "/teacher-my-profile", onClick: () => navigate("/teacher-my-profile") },
        { key: "settings", label: "Settings", Icon: Gear, activePath: "/teacher-settings", onClick: () => navigate("/teacher-settings") },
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

  const handleLogout = () => {
    localStorage.clear();
    navigate("/login");
  };

  return (
    <div style={{ width, flexShrink: 0, height: "100vh", position: "sticky", top: 0, alignSelf: "flex-start", transition: "width 0.28s cubic-bezier(0.4, 0, 0.2, 1)" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Inter:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; }
        .og-ts-item:hover { background: rgba(255,255,255,0.08) !important; }
        .og-ts-logout:hover { background: rgba(255,69,58,0.18) !important; }
        .og-ts-theme { position: relative; width: 42px; height: 24px; border-radius: 999px; border: none; cursor: pointer; flex-shrink: 0; transition: background 0.2s ease; }
        .og-ts-thumb { position: absolute; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; display: flex; align-items: center; justify-content: center; transition: left 0.2s ease; }
        .og-ts-toggle { background: transparent; border: none; color: rgba(255,255,255,0.55); cursor: pointer; width: 28px; height: 28px; border-radius: 8px; display: flex; align-items: center; justify-content: center; transition: background 0.15s ease, color 0.15s ease; flex-shrink: 0; }
        .og-ts-toggle:hover { background: rgba(255,255,255,0.1); color: #fff; }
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
        {/* LOGO */}
        <div style={{ position: "relative", padding: "22px 0", flexShrink: 0 }}>
          <div
            onClick={() => navigate("/")}
            style={{ display: "flex", justifyContent: "center", alignItems: "center", cursor: "pointer" }}
          >
            <img src={logo} alt="logo" style={{ width: 72, height: 72, objectFit: "contain" }} />
          </div>

          {!collapsed && (
            <button
              className="og-ts-toggle"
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
              className="og-ts-toggle"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}

        {/* NAV GROUPS */}
        <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden", padding: "0 12px" }}>
          {GROUPS.map((group) => (
            <div key={group.label}>
              {group.items.map(({ key, label, Icon, activePath, onClick }) => {
                const active = isActive(activePath);
                return (
                  <button
                    key={key}
                    className="og-ts-item"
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
          <div style={{ display: "flex", alignItems: "center", width: "100%", padding: "9px 0", marginBottom: 4 }}>
            <span style={iconSlotStyle(false)}>
              <button
                className="og-ts-theme"
                onClick={toggleTheme}
                style={{ background: isDark ? C.orange : "rgba(255,255,255,0.15)" }}
                aria-label="Toggle theme"
              >
                <span className="og-ts-thumb" style={{ left: isDark ? 21 : 3, color: isDark ? C.orangeDeep : C.slateLight }}>
                  {isDark ? <MoonStarsFill size={9} /> : <SunFill size={9} />}
                </span>
              </button>
            </span>
            <span style={labelStyle}>Theme</span>
          </div>

          <button
            className="og-ts-logout"
            title={collapsed ? "Logout" : undefined}
            onClick={handleLogout}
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

export default TeacherSidebar;
