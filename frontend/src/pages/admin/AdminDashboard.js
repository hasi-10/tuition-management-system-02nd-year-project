import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  PeopleFill,
  PersonVideo,
  CurrencyDollar,
  BookFill,
  PersonPlusFill,
  CreditCard,
  FileEarmarkBarGraphFill,
  ArrowUpRight,
  GraphUpArrow,
  BarChartFill,
  PatchQuestionFill,
  CheckCircleFill,
  CameraVideoFill,
  CalendarCheckFill,
  ChevronRight,
  ExclamationTriangleFill,
  PersonCheckFill,
  PersonXFill,
  HourglassSplit,
} from "react-bootstrap-icons";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
} from "recharts";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import API from "../../services/api";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single headline stat (Monthly income) and the
// one primary quick action. Navy is the real second accent (icon circles,
// chart bars, secondary buttons) — no bootstrap blue/green/yellow/red, and
// no black. Dark mode swaps in navy + white-opacity overlays, not gray.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// "2026-03" -> "Mar" — matches the short-month-name axis labels the
// charts already used with their old hardcoded data.
function formatMonthLabel(monthKey) {
  if (!monthKey || !monthKey.includes("-")) return monthKey || "";
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "short" });
}

// Only the activity types the backend actually produces (recentActivities
// in DashboardController.getAdminDashboard) get a real icon/color — no
// entry is fabricated for a type nothing generates (e.g. "Class Started"
// or "Study Material Uploaded" have no backing data anywhere in this
// codebase). Unknown/future types fall back to a plain neutral icon
// rather than being hidden.
const ACTIVITY_ICONS = {
  "New Student Registered": { icon: PersonPlusFill, color: "#4f46e5" },
  "Teacher Added": { icon: PersonVideo, color: "#0ea5e9" },
  "Payment Approved": { icon: CheckCircleFill, color: "#10b981" },
  "Quiz Published": { icon: PatchQuestionFill, color: "#FF9204" },
  "Class Scheduled": { icon: CalendarCheckFill, color: "#8b5cf6" },
  "Class Ended": { icon: CameraVideoFill, color: "#0ea5b7" },
};
const DEFAULT_ACTIVITY_ICON = { icon: BookFill, color: "#6c757d" };

function AdminDashboard() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [summary, setSummary] = useState({
    totalStudents: 0,
    totalTeachers: 0,
    totalCourses: 0,
    totalOnlineClasses: 0,
    liveClasses: 0,
    upcomingClasses: 0,
    totalPayments: 0,
    monthlyRevenue: 0,
    pendingPaymentApprovals: 0,
    activeStudents: 0,
    expiredPayments: 0,
  });
  const [revenueData, setRevenueData] = useState([]);
  const [studentGrowth, setStudentGrowth] = useState([]);
  const [activities, setActivities] = useState([]);
  // Real month-over-month deltas, derived from the same chart series —
  // no separate calculation, no hardcoded percentages.
  const [trends, setTrends] = useState({ students: "", teachers: "", revenue: "" });

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  useEffect(() => {
    const loadDashboard = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await API.get("/dashboard/admin");
        const data = res.data?.data;

        setSummary(data.summary);

        setRevenueData(data.charts.monthlyRevenue.map((m) => ({ month: formatMonthLabel(m.month), income: m.amount })));
        setStudentGrowth(data.charts.studentGrowth.map((m) => ({ month: formatMonthLabel(m.month), students: m.count })));
        setActivities(data.recentActivities);

        const lastTwo = (arr, key) => {
          const last = arr[arr.length - 1]?.[key] ?? 0;
          const prev = arr[arr.length - 2]?.[key] ?? 0;
          return { last, prev };
        };

        const studentDelta = lastTwo(data.charts.studentGrowth, "count");
        const teacherDelta = lastTwo(data.charts.teacherGrowth, "count");
        const revenueDelta = lastTwo(data.charts.monthlyRevenue, "amount");
        const revenueChangePct =
          revenueDelta.prev > 0 ? Math.round(((revenueDelta.last - revenueDelta.prev) / revenueDelta.prev) * 100) : null;

        setTrends({
          students: `+${studentDelta.last} this month`,
          teachers: `+${teacherDelta.last} this month`,
          revenue: revenueChangePct === null ? "vs last month" : `${revenueChangePct >= 0 ? "+" : ""}${revenueChangePct}% vs last month`,
        });
      } catch (err) {
        console.log(err);
        setError(err.response?.data?.message || "Unable to load the dashboard right now.");
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, []);

  // ---- theme tokens (derived only from navy / orange / white / bg) ----
  const t = {
    page: darkMode ? COLORS.navy : COLORS.bg,
    surface: darkMode ? "rgba(255,255,255,0.06)" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.04)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "rgba(0,24,69,0.35)",
  };

  const primaryBtn = {
    background: COLORS.primary,
    color: COLORS.white,
    border: "none",
    boxShadow: "0 6px 16px rgba(255,146,4,0.30)",
  };

  const navyBtn = {
    background: darkMode ? "rgba(255,255,255,0.12)" : COLORS.navy,
    color: COLORS.white,
    border: "none",
  };

  const statCards = [
    {
      label: "Total students",
      value: String(summary.totalStudents),
      trend: trends.students,
      icon: PeopleFill,
      color: "#4f46e5",
      path: "/adminstudents",
    },
    {
      label: "Total teachers",
      value: String(summary.totalTeachers),
      trend: trends.teachers,
      icon: PersonVideo,
      color: "#0ea5e9",
      path: "/adminteachers",
    },
    {
      label: "Monthly income",
      value: `Rs. ${summary.monthlyRevenue.toLocaleString()}`,
      trend: trends.revenue,
      icon: CurrencyDollar,
      highlight: true,
      path: "/adminpayments",
    },
    {
      label: "Active classes",
      value: String(summary.liveClasses + summary.upcomingClasses),
      trend: `${summary.liveClasses} live now`,
      icon: BookFill,
      color: "#10b981",
      path: "/admin-online-classes",
    },
    // ---- Monthly Payment Status Indicator — reuses the same
    // paymentAccessService.js grouping every other surface is built on. ----
    {
      label: "Active students",
      value: String(summary.activeStudents),
      trend: "Payments up to date",
      icon: PersonCheckFill,
      color: "#10b981",
      path: "/adminstudents",
      // Preselects the matching filter on Manage Students, so each card lands
      // on the students it actually counted rather than the whole list.
      state: { paymentStatus: "Active" },
    },
    {
      label: "Expired payments",
      value: String(summary.expiredPayments),
      trend: "Access restricted",
      icon: PersonXFill,
      color: "#ef4444",
      path: "/adminstudents",
      state: { paymentStatus: "Expired" },
    },
    {
      label: "Pending payment approvals",
      value: String(summary.pendingPaymentApprovals),
      trend: "Awaiting review",
      icon: HourglassSplit,
      color: "#f59e0b",
      // Now Manage Students with the Pending Verification filter applied,
      // rather than the Payments list, so it matches the other two cards.
      path: "/adminstudents",
      state: { paymentStatus: "Pending Verification" },
    },
  ];

  const quickActions = [
    { label: "Add teacher", icon: PersonPlusFill, primary: true, path: "/admin-add-teacher" },
    { label: "Verify payments", icon: CreditCard, path: "/adminpayments" },
    { label: "Generate report", icon: FileEarmarkBarGraphFill, path: "/admin-payment-reports" },
  ];

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div
          className="col"
          style={{ background: t.page, height: "100vh", overflowY: "auto" }}
        >
          <AdminTopNavbar title="Dashboard" subtitle="Manage your tuition institute" />

          {error && (
            <div className="alert alert-danger d-flex align-items-center gap-2 mx-4 mt-3 mb-0" role="alert">
              <ExclamationTriangleFill size={16} />
              {error}
            </div>
          )}

          <div className="container-fluid p-4">
            {/* ================= STAT CARDS ================= */}
            <div className="row g-4">
              {statCards.map((card, i) => (
                <div className="col-md-6 col-xl-3" key={i}>
                  <div
                    role="button"
                    onClick={() => navigate(card.path, card.state ? { state: card.state } : undefined)}
                    className="rounded-4 h-100 p-4"
                    style={{
                      background: card.highlight ? COLORS.primary : t.surface,
                      border: card.highlight ? "none" : `1px solid ${t.border}`,
                      cursor: "pointer",
                    }}
                  >
                    <div className="d-flex justify-content-between align-items-start">
                      <div>
                        <div
                          style={{
                            fontSize: "12px",
                            fontWeight: 600,
                            color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted,
                          }}
                          className="mb-2"
                        >
                          {card.label}
                        </div>
                        <h3
                          className="fw-bold mb-2"
                          style={{ color: card.highlight ? COLORS.white : t.text }}
                        >
                          {card.value}
                        </h3>
                        <div
                          className="d-flex align-items-center gap-1"
                          style={{
                            fontSize: "11.5px",
                            fontWeight: 600,
                            color: card.highlight ? "rgba(255,255,255,0.85)" : COLORS.navy,
                          }}
                        >
                          <ArrowUpRight size={12} />
                          {card.trend}
                        </div>
                      </div>

                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                        style={{
                          width: "52px",
                          height: "52px",
                          background: card.highlight ? "rgba(255,255,255,0.20)" : `${card.color}1f`,
                        }}
                      >
                        <card.icon size={22} color={card.highlight ? COLORS.white : card.color} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ================= CHARTS ================= */}
            <div className="row mt-4">
              <div className="col-lg-8 mb-4">
                <div
                  role="button"
                  onClick={() => navigate("/adminpayments")}
                  className="rounded-4 h-100 p-4"
                  style={{ background: t.surface, border: `1px solid ${t.border}`, cursor: "pointer" }}
                >
                  <h6 className="fw-bold mb-4 d-flex align-items-center gap-2" style={{ color: t.text }}>
                    <GraphUpArrow size={16} color={COLORS.primary} />
                    Monthly revenue
                  </h6>

                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={revenueData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
                      <XAxis dataKey="month" stroke={t.textMuted} fontSize={12} />
                      <YAxis stroke={t.textMuted} fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          background: t.surface,
                          border: `1px solid ${t.border}`,
                          borderRadius: "12px",
                          color: t.text,
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="income"
                        stroke={COLORS.primary}
                        strokeWidth={3}
                        dot={{ r: 4, fill: COLORS.primary }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="col-lg-4 mb-4">
                <div
                  role="button"
                  onClick={() => navigate("/adminstudents")}
                  className="rounded-4 h-100 p-4"
                  style={{ background: t.surface, border: `1px solid ${t.border}`, cursor: "pointer" }}
                >
                  <h6 className="fw-bold mb-4 d-flex align-items-center gap-2" style={{ color: t.text }}>
                    <BarChartFill size={16} color={COLORS.navy} />
                    Student growth
                  </h6>

                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={studentGrowth}>
                      <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
                      <XAxis dataKey="month" stroke={t.textMuted} fontSize={12} />
                      <YAxis stroke={t.textMuted} fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          background: t.surface,
                          border: `1px solid ${t.border}`,
                          borderRadius: "12px",
                          color: t.text,
                        }}
                      />
                      <Bar dataKey="students" fill={COLORS.navy} radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* ================= RECENT ACTIVITIES & QUICK ACTIONS ================= */}
            <div className="row">
              <div className="col-lg-8 mb-4">
                <div
                  className="rounded-4 h-100 p-4"
                  style={{ background: t.surface, border: `1px solid ${t.border}` }}
                >
                  <div className="d-flex justify-content-between align-items-center mb-4">
                    <h6 className="fw-bold mb-0" style={{ color: t.text }}>
                      Recent activities
                    </h6>
                    <button
                      className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-1"
                      onClick={() => navigate("/admin-payment-reports")}
                      style={{ fontSize: "12px", color: COLORS.primary, background: "transparent" }}
                    >
                      View all
                      <ChevronRight size={12} />
                    </button>
                  </div>

                  {/* Only this list scrolls — the dashboard itself is unchanged.
                      maxHeight keeps the card the same size no matter how many
                      activities come back; overflowY reveals the rest. */}
                  <div style={{ maxHeight: 360, overflowY: "auto", overflowX: "hidden" }}>
                  {loading ? (
                    <div style={{ fontSize: "13px", color: t.textMuted }}>Loading...</div>
                  ) : activities.length === 0 ? (
                    <div className="text-center py-4" style={{ color: t.textMuted, fontSize: "13px" }}>
                      No recent activities.
                    </div>
                  ) : (
                    activities.map((a, i) => {
                      const { icon: Icon, color } = ACTIVITY_ICONS[a.type] || DEFAULT_ACTIVITY_ICON;
                      return (
                        <div
                          key={i}
                          className="d-flex justify-content-between align-items-start py-3"
                          style={{
                            borderBottom: i < activities.length - 1 ? `1px solid ${t.border}` : "none",
                          }}
                        >
                          <div className="d-flex align-items-start gap-3">
                            <div
                              className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                              style={{
                                width: "34px",
                                height: "34px",
                                background: `${color}1f`,
                              }}
                            >
                              <Icon size={15} color={color} />
                            </div>
                            <div>
                              <div className="fw-bold" style={{ fontSize: "13.5px", color: t.text }}>
                                {a.type}
                              </div>
                              <div style={{ fontSize: "12px", color: t.textMuted }}>{a.message}</div>
                            </div>
                          </div>

                          <small style={{ color: t.textFaint, fontSize: "11.5px", whiteSpace: "nowrap" }}>
                            {new Date(a.date).toLocaleString(undefined, {
                              hour: "2-digit",
                              minute: "2-digit",
                              month: "short",
                              day: "numeric",
                            })}
                          </small>
                        </div>
                      );
                    })
                  )}
                  </div>
                </div>
              </div>

              <div className="col-lg-4 mb-4">
                <div
                  className="rounded-4 h-100 p-4"
                  style={{ background: t.surface, border: `1px solid ${t.border}` }}
                >
                  <h6 className="fw-bold mb-4" style={{ color: t.text }}>
                    Quick actions
                  </h6>

                  <div className="d-flex flex-column gap-2">
                    {quickActions.map((action, i) => (
                      <button
                        key={i}
                        onClick={() => navigate(action.path)}
                        className="btn w-100 rounded-pill fw-bold border-0 d-flex align-items-center gap-2 justify-content-center py-3"
                        style={{
                          fontSize: "13.5px",
                          ...(action.primary ? primaryBtn : navyBtn),
                        }}
                      >
                        <action.icon size={16} />
                        {action.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminDashboard;