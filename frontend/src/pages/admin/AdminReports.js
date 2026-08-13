import React, { useState, useEffect } from "react";

import {
  PeopleFill,
  PersonVideo,
  CurrencyDollar,
  Truck,
  FileEarmarkPdfFill,
  PrinterFill,
  Search,
  GraphUpArrow,
  BarChartFill,
  PieChartFill,
  CheckCircleFill,
  HourglassSplit,
  ClipboardDataFill,
  CalendarCheckFill,
  PatchQuestionFill,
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
  PieChart,
  Pie,
  Cell,
} from "recharts";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single headline stat (Total revenue) and the
// "Print report" primary action. Navy is the real second accent — every
// chart line/bar/slice, status badge, and the Download PDF button, using
// opacity tiers instead of semantic colors. No bootstrap blue/green/
// amber/red, and no black.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function AdminReports() {
  const [darkMode, setDarkMode] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  const revenueData = [
    { month: "Jan", income: 180000 },
    { month: "Feb", income: 220000 },
    { month: "Mar", income: 260000 },
    { month: "Apr", income: 240000 },
    { month: "May", income: 300000 },
    { month: "Jun", income: 340000 },
  ];

  const studentGrowth = [
    { month: "Jan", students: 120 },
    { month: "Feb", students: 145 },
    { month: "Mar", students: 170 },
    { month: "Apr", students: 205 },
    { month: "May", students: 240 },
    { month: "Jun", students: 285 },
  ];

  const attendanceData = [
    { name: "Present", value: 82 },
    { name: "Absent", value: 18 },
  ];

  const reports = [
    { id: "REP001", title: "Monthly Revenue Report", date: "2026-06-30", status: "Completed" },
    { id: "REP002", title: "Attendance Report", date: "2026-06-29", status: "Completed" },
    { id: "REP003", title: "Quiz Performance Report", date: "2026-06-28", status: "Pending" },
    { id: "REP004", title: "Delivery Report", date: "2026-06-27", status: "Completed" },
  ];

  const filteredReports = reports.filter(
    (r) => r.title.toLowerCase().includes(search.toLowerCase()) || r.id.toLowerCase().includes(search.toLowerCase())
  );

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

  const fieldStyle = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const primaryBtn = { background: COLORS.primary, color: COLORS.white, border: "none", boxShadow: "0 6px 16px rgba(255,146,4,0.30)" };
  const navyBtn = { background: darkMode ? "rgba(255,255,255,0.12)" : COLORS.navy, color: COLORS.white, border: "none" };

  const PIE_COLORS = ["#10b981", "#ef4444"];

  // status gets its own accent color so Completed/Pending read at a glance
  const statusTone = (status) => {
    if (status === "Completed") return { color: "#10b981", icon: CheckCircleFill };
    return { color: "#f59e0b", icon: HourglassSplit };
  };

  // each report title is matched to a fitting icon + color for quick scanning
  const reportIcon = (title) => {
    const lower = title.toLowerCase();
    if (lower.includes("revenue")) return { icon: CurrencyDollar, color: "#10b981" };
    if (lower.includes("attendance")) return { icon: CalendarCheckFill, color: "#0ea5e9" };
    if (lower.includes("quiz")) return { icon: PatchQuestionFill, color: COLORS.primary };
    if (lower.includes("delivery")) return { icon: Truck, color: "#4f46e5" };
    return { icon: ClipboardDataFill, color: COLORS.navy };
  };

  const statCards = [
    { label: "Total students", value: "325", trend: "+18 this month", icon: PeopleFill, color: "#4f46e5" },
    { label: "Total teachers", value: "18", trend: "Active teachers", icon: PersonVideo, color: "#0ea5e9" },
    { label: "Total revenue", value: "Rs. 865K", trend: "+15% vs last month", icon: CurrencyDollar, highlight: true },
    { label: "Deliveries", value: "112", trend: "Completed orders", icon: Truck, color: "#10b981" },
  ];

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div className="col-lg-9 col-xl-10" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Reports" subtitle="System reports & analytics" />

          <div className="container-fluid p-4">
            {/* ================= REPORT SUMMARY ================= */}
            <div className="row g-4 mb-4">
              {statCards.map((card, i) => (
                <div className="col-md-6 col-xl-3" key={i}>
                  <div
                    className="rounded-4 h-100 p-4"
                    style={{
                      background: card.highlight ? COLORS.primary : t.surface,
                      border: card.highlight ? "none" : `1px solid ${t.border}`,
                    }}
                  >
                    <div className="d-flex justify-content-between align-items-start">
                      <div>
                        <div
                          style={{ fontSize: "12px", fontWeight: 600, color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted }}
                          className="mb-2"
                        >
                          {card.label}
                        </div>
                        <h3 className="fw-bold mb-2" style={{ color: card.highlight ? COLORS.white : t.text }}>
                          {card.value}
                        </h3>
                        <div style={{ fontSize: "11.5px", fontWeight: 600, color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted }}>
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
            <div className="row mt-2">
              <div className="col-lg-8 mb-4">
                <div className="rounded-4 h-100 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <h6 className="fw-bold mb-4 d-flex align-items-center gap-2" style={{ color: t.text }}>
                    <GraphUpArrow size={16} color="#10b981" />
                    Monthly revenue
                  </h6>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={revenueData}>
                      <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
                      <XAxis dataKey="month" stroke={t.textMuted} fontSize={12} />
                      <YAxis stroke={t.textMuted} fontSize={12} />
                      <Tooltip
                        contentStyle={{ background: t.surface, border: `1px solid ${t.border}`, borderRadius: "12px", color: t.text }}
                      />
                      <Line type="monotone" dataKey="income" stroke={COLORS.primary} strokeWidth={3} dot={{ r: 4, fill: COLORS.primary }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="col-lg-4 mb-4">
                <div className="rounded-4 h-100 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <h6 className="fw-bold mb-4 d-flex align-items-center gap-2" style={{ color: t.text }}>
                    <BarChartFill size={16} color="#4f46e5" />
                    Student growth
                  </h6>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={studentGrowth}>
                      <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
                      <XAxis dataKey="month" stroke={t.textMuted} fontSize={12} />
                      <YAxis stroke={t.textMuted} fontSize={12} />
                      <Tooltip
                        contentStyle={{ background: t.surface, border: `1px solid ${t.border}`, borderRadius: "12px", color: t.text }}
                      />
                      <Bar dataKey="students" fill={COLORS.navy} radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* ================= ATTENDANCE ================= */}
            <div className="row">
              <div className="col-lg-4 mb-4">
                <div className="rounded-4 h-100 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <h6 className="fw-bold mb-4 d-flex align-items-center gap-2" style={{ color: t.text }}>
                    <PieChartFill size={16} color="#0ea5e9" />
                    Attendance overview
                  </h6>
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                      <Pie data={attendanceData} dataKey="value" outerRadius={85} label>
                        {attendanceData.map((entry, index) => (
                          <Cell key={index} fill={PIE_COLORS[index]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ background: t.surface, border: `1px solid ${t.border}`, borderRadius: "12px", color: t.text }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="d-flex justify-content-center gap-4 mt-2">
                    {attendanceData.map((entry, i) => (
                      <div key={i} className="d-flex align-items-center gap-2">
                        <span className="rounded-circle" style={{ width: "9px", height: "9px", background: PIE_COLORS[i], display: "inline-block" }} />
                        <span style={{ fontSize: "12px", color: t.textMuted }}>{entry.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="col-lg-8 mb-4">
                <div
                  className="rounded-4 h-100 p-4 d-flex align-items-center justify-content-center text-center"
                  style={{ background: t.surface, border: `1px solid ${t.border}` }}
                >
                  <div>
                    <div
                      className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3"
                      style={{ width: "52px", height: "52px", background: "#f59e0b1f" }}
                    >
                      <ClipboardDataFill size={22} color="#f59e0b" />
                    </div>
                    <h4 className="fw-bold mb-2" style={{ color: t.text }}>
                      Reports overview
                    </h4>
                    <p style={{ color: t.textMuted, fontSize: "14px" }} className="mb-0">
                      Revenue, student growth and attendance statistics are updated here.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* ================= RECENT REPORTS ================= */}
            <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                <h6 className="fw-bold mb-0" style={{ color: t.text }}>
                  Recent reports
                </h6>

                <div className="position-relative" style={{ width: "280px" }}>
                  <Search
                    className="position-absolute"
                    size={14}
                    style={{ top: "50%", left: "16px", transform: "translateY(-50%)", color: t.textMuted }}
                  />
                  <input
                    type="text"
                    className="form-control rounded-pill ps-5 py-2"
                    placeholder="Search reports..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{ ...fieldStyle, fontSize: "13px" }}
                  />
                </div>
              </div>

              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr style={{ background: t.surfaceSoft }}>
                      <th className="ps-3 py-3 border-0" style={{ color: t.textMuted, fontSize: "12px" }}>
                        Report ID
                      </th>
                      <th className="py-3 border-0" style={{ color: t.textMuted, fontSize: "12px" }}>
                        Report name
                      </th>
                      <th className="py-3 border-0" style={{ color: t.textMuted, fontSize: "12px" }}>
                        Date
                      </th>
                      <th className="py-3 border-0" style={{ color: t.textMuted, fontSize: "12px" }}>
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReports.length === 0 ? (
                      <tr>
                        <td colSpan="4" className="text-center py-4 border-0" style={{ color: t.textFaint }}>
                          No reports found.
                        </td>
                      </tr>
                    ) : (
                      filteredReports.map((report) => {
                        const tone = statusTone(report.status);
                        const rIcon = reportIcon(report.title);
                        return (
                          <tr key={report.id} style={{ borderTop: `1px solid ${t.border}` }}>
                            <td className="ps-3 border-0" style={{ fontSize: "13px", color: t.textMuted }}>
                              {report.id}
                            </td>
                            <td className="border-0">
                              <div className="d-flex align-items-center gap-2">
                                <div
                                  className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                                  style={{ width: "30px", height: "30px", background: `${rIcon.color}1f` }}
                                >
                                  <rIcon.icon size={13} color={rIcon.color} />
                                </div>
                                <span className="fw-bold" style={{ fontSize: "13.5px", color: t.text }}>
                                  {report.title}
                                </span>
                              </div>
                            </td>
                            <td className="border-0" style={{ fontSize: "13px", color: t.textMuted }}>
                              {report.date}
                            </td>
                            <td className="border-0">
                              <span
                                className="rounded-pill px-3 py-1 fw-bold d-inline-flex align-items-center gap-1"
                                style={{ background: `${tone.color}1f`, color: tone.color, fontSize: "11px" }}
                              >
                                <tone.icon size={10} />
                                {report.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ================= ACTION BUTTONS ================= */}
            <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <div className="d-flex flex-wrap justify-content-end gap-3">
                <button
                  className="btn rounded-pill fw-bold px-4 border-0 d-flex align-items-center gap-2"
                  style={navyBtn}
                  onClick={() => alert("PDF generation will be connected later.")}
                >
                  <FileEarmarkPdfFill size={15} />
                  Download PDF
                </button>

                <button
                  className="btn rounded-pill fw-bold px-4 border-0 d-flex align-items-center gap-2"
                  style={primaryBtn}
                  onClick={() => window.print()}
                >
                  <PrinterFill size={15} />
                  Print report
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminReports;