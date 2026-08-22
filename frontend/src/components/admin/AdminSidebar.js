import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  HouseDoorFill,
  PeopleFill,
  PersonVideo,
  Calendar3,
  CameraVideo,
  CameraVideoFill,
  CalendarCheckFill,
  ClipboardDataFill,
  CreditCardFill,
  FolderFill,
  Truck,
  ChatSquareTextFill,
  ChatLeftTextFill,
  FileBarGraphFill,
  JournalCheck,
  PatchQuestionFill,
  PersonCircle,
  Gear,
  BoxArrowRight,
  ChevronLeft,
  ChevronRight,
  BoxSeam,
} from "react-bootstrap-icons";
import logo from "../../assets/image-removebg-preview.png";

function AdminSidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  const isActive = (path) => location.pathname === path;

  // NOTE: the Theme toggle was removed from this sidebar. The app-wide theme
  // system itself is untouched — every page still reads
  // localStorage "theme" on mount, so any value already stored keeps being
  // honoured. Only the control that used to change it from here is gone.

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
        { key: "class-recordings", label: "Class Recordings", Icon: CameraVideoFill, activePath: "/admin-class-recordings", onClick: () => navigate("/admin-class-recordings") },
        { key: "create-quiz", label: "Create Quiz", Icon: PatchQuestionFill, activePath: "/admin-create-quiz", onClick: () => navigate("/admin-create-quiz") },
        { key: "attendance-management", label: "Attendance Records", Icon: ClipboardDataFill, activePath: "/admin-attendance", onClick: () => navigate("/admin-attendance") },
      ],
    },
    {
      label: "Account",
      items: [
        { key: "payments", label: "Payments", Icon: CreditCardFill, activePath: "/adminpayments", onClick: () => navigate("/adminpayments") },
        { key: "material", label: "Upload Tutes", Icon: FolderFill, activePath: "/admin-study-materials", onClick: () => navigate("/admin-study-materials") },
        { key: "order-material", label: "Add Orders", Icon: BoxSeam, activePath: "/order-material", onClick: () => navigate("/order-material") },
        { key: "delivery", label: "Delivery Tracking", Icon: Truck, activePath: "/admin-delivery-tracking", onClick: () => navigate("/admin-delivery-tracking") },
        { key: "requests", label: "Request Management", Icon: ChatSquareTextFill, activePath: "/admin-requests", onClick: () => navigate("/admin-requests") },
        // Messages RECEIVED from the Home page contact form — read only.
        // Sits next to Request Management (the other inbox-style screen) and
        // deliberately ABOVE the scroll fold: at the end of the list it was
        // ~170px below the visible area and effectively undiscoverable.
        // Distinct from "Contact Us", which edits the details shown on the
        // public page rather than showing what visitors sent.
        { key: "messages", label: "Messages", Icon: ChatLeftTextFill, activePath: "/admin-messages", onClick: () => navigate("/admin-messages") },
        // Points at the real report generator. "/admin-reports" was a mock page
        // (hardcoded student-growth and attendance charts, fake report list)
        // with no payment filtering at all.
        { key: "reports", label: "Payment Reports", Icon: FileBarGraphFill, activePath: "/admin-payment-reports", onClick: () => navigate("/admin-payment-reports") },
        { key: "assessments", label: "Results Management", Icon: JournalCheck, activePath: "/admin-assessments", onClick: () => navigate("/admin-assessments") },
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
            <img src={logo} alt="logo" style={{ width: 104, height: 104, maxWidth: "100%", objectFit: "contain" }} />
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
        {/* minHeight: 0 is required, not cosmetic. A flex item defaults to
            min-height: auto, so this list refused to shrink below its own
            content height and overflowed the column instead of scrolling —
            which pushed the last entries (Messages, Contact Us, Settings)
            underneath the pinned Logout button, where they were invisible and
            unclickable. With minHeight: 0 the list scrolls as intended and
            every entry stays reachable however long the menu grows. */}
        <div
          className="og-as-navgroups"
          style={{ flex: 1, minHeight: 0, overflowY: "auto", overflowX: "hidden", padding: "0 12px" }}
        >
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
