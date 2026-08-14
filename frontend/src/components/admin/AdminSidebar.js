import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  HouseDoorFill,
  PeopleFill,
  PersonVideo,
  Calendar3,
  CameraVideo,
  CalendarCheckFill,
  ClipboardDataFill,
  CreditCardFill,
  FolderFill,
  Truck,
  ChatSquareTextFill,
  FileBarGraphFill,
  JournalCheck,
  PatchQuestionFill,
  PersonCircle,
  Gear,
  BoxArrowRight,
  SunFill,
  MoonStarsFill,
  ChevronLeft,
  ChevronRight,
  BoxSeam,
} from "react-bootstrap-icons";
import logo from "../../assets/image-removebg-preview.png";

function AdminSidebar() {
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
    // Every admin page reads the theme from localStorage once on mount,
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
        { key: "dashboard", label: "Dashboard", Icon: HouseDoorFill, activePath: "/admindashboard", onClick: () => navigate("/admindashboard") },
        { key: "students", label: "Manage Students", Icon: PeopleFill, activePath: "/adminstudents", onClick: () => navigate("/adminstudents") },
        { key: "teachers", label: "Manage Teachers", Icon: PersonVideo, activePath: "/adminteachers", onClick: () => navigate("/adminteachers") },
        { key: "timetable", label: "Class Timetable", Icon: Calendar3, activePath: "/admin-class-timetable", onClick: () => navigate("/admin-class-timetable") },
        { key: "online", label: "Online Classes", Icon: CameraVideo, activePath: "/admin-online-classes", onClick: () => navigate("/admin-online-classes") },
        { key: "create-quiz", label: "Create Quiz", Icon: PatchQuestionFill, activePath: "/admin-create-quiz", onClick: () => navigate("/admin-create-quiz") },
        { key: "attendance", label: "Class Attendance", Icon: CalendarCheckFill, activePath: "/admin-class-attendance", onClick: () => navigate("/admin-class-attendance") },
        { key: "attendance-management", label: "Attendance Management", Icon: ClipboardDataFill, activePath: "/admin-attendance", onClick: () => navigate("/admin-attendance") },
      ],
    },
    {
      label: "Account",
      items: [
        { key: "payments", label: "Payments", Icon: CreditCardFill, activePath: "/adminpayments", onClick: () => navigate("/adminpayments") },
        { key: "material", label: "Study Materials", Icon: FolderFill, activePath: "/admin-study-materials", onClick: () => navigate("/admin-study-materials") },
        { key: "order-material", label: "Order Material", Icon: BoxSeam, activePath: "/order-material", onClick: () => navigate("/order-material") },
        { key: "delivery", label: "Delivery Tracking", Icon: Truck, activePath: "/admin-delivery-tracking", onClick: () => navigate("/admin-delivery-tracking") },
        { key: "requests", label: "Request Management", Icon: ChatSquareTextFill, activePath: "/admin-requests", onClick: () => navigate("/admin-requests") },
        { key: "reports", label: "Reports", Icon: FileBarGraphFill, activePath: "/admin-reports", onClick: () => navigate("/admin-reports") },
        { key: "assessments", label: "Assessments", Icon: JournalCheck, activePath: "/admin-assessments", onClick: () => navigate("/admin-assessments") },
        { key: "profile", label: "My Profile", Icon: PersonCircle, activePath: "/admin-profile", onClick: () => navigate("/admin-profile") },
        { key: "settings", label: "Settings", Icon: Gear, activePath: "/admin-settings", onClick: () => navigate("/admin-settings") },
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
        .og-as-item:hover { background: rgba(255,255,255,0.08) !important; }
        .og-as-logout:hover { background: rgba(255,69,58,0.18) !important; }
        .og-as-theme { position: relative; width: 42px; height: 24px; border-radius: 999px; border: none; cursor: pointer; flex-shrink: 0; transition: background 0.2s ease; }
        .og-as-thumb { position: absolute; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: #fff; display: flex; align-items: center; justify-content: center; transition: left 0.2s ease; }
        .og-as-toggle { background: transparent; border: none; color: rgba(255,255,255,0.55); cursor: pointer; width: 28px; height: 28px; border-radius: 8px; display: flex; align-items: center; justify-content: center; transition: background 0.15s ease, color 0.15s ease; flex-shrink: 0; }
        .og-as-toggle:hover { background: rgba(255,255,255,0.1); color: #fff; }
        .og-as-navgroups { scrollbar-width: none; -ms-overflow-style: none; }
        .og-as-navgroups::-webkit-scrollbar { display: none; width: 0; height: 0; }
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
              className="og-as-toggle"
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
              className="og-as-toggle"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}

        {/* NAV GROUPS */}
        <div className="og-as-navgroups" style={{ flex: 1, overflowY: "auto", overflowX: "hidden", padding: "0 12px" }}>
          {GROUPS.map((group) => (
            <div key={group.label}>
              {group.items.map(({ key, label, Icon, activePath, onClick }) => {
                const active = isActive(activePath);
                return (
                  <button
                    key={key}
                    className="og-as-item"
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
                className="og-as-theme"
                onClick={toggleTheme}
                style={{ background: isDark ? C.orange : "rgba(255,255,255,0.15)" }}
                aria-label="Toggle theme"
              >
                <span className="og-as-thumb" style={{ left: isDark ? 21 : 3, color: isDark ? C.orangeDeep : C.slateLight }}>
                  {isDark ? <MoonStarsFill size={9} /> : <SunFill size={9} />}
                </span>
              </button>
            </span>
            <span style={labelStyle}>Theme</span>
          </div>

          <button
            className="og-as-logout"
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

export default AdminSidebar;
