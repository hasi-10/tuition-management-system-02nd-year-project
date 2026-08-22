import React, { useState, useEffect } from "react";
import axios from "axios";
import jsPDF from "jspdf";
import pdfSafe, { pdfSafeRows } from "../../utils/pdfText";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Line, Doughnut, Bar } from "react-chartjs-2";
import {
  ExclamationTriangleFill,
  CollectionPlayFill,
  PeopleFill,
  GraphUp,
  CheckCircleFill,
  ClockHistory,
  XCircleFill,
  StopwatchFill,
  TrophyFill,
  FunnelFill,
} from "react-bootstrap-icons";

import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";
import logo from "../../assets/image-removebg-preview.png";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend);

const AT_RISK_THRESHOLD = 75;

// Same threshold the backend already uses to build atRiskStudents — this
// just labels each row, it doesn't re-filter anything.
const riskStatusFor = (pct) =>
  pct < AT_RISK_THRESHOLD
    // No emoji here: this label goes into the exported PDF, and jsPDF's
    // standard fonts cannot encode emoji — they came out as "Ø=Ý4" on every
    // at-risk row. The badge's red/green colour already carries the meaning.
    ? { label: "At Risk", className: "badge bg-danger" }
    : { label: "Good", className: "badge bg-success" };

const COLORS = {
  navy: "#001845",
  primary: "#FF9204",
  success: "#16a34a",
  danger: "#dc3545",
  secondary: "#6c757d",
};

const emptyData = {
  summary: {
    totalClasses: 0,
    totalStudents: 0,
    avgAttendancePct: 0,
    presentPct: 0,
    latePct: 0,
    leftEarlyPct: 0,
    avgClassDurationMinutes: 0,
  },
  monthlyTrend: [],
  weeklyAttendance: [],
  statusDistribution: { Present: 0, Late: 0, "Left Early": 0, Absent: 0 },
  topStudents: [],
  atRiskStudents: [],
  filterOptions: { subjects: [], grades: [], classTypes: [] },
};

const emptyFilters = { subject: "", grade: "", classType: "", month: "", date: "", sessionId: "" };

// "08:00" (24h) -> "8:00 AM" — used to label the "Scheduled Class"
// dropdown like a real timetable entry.
function formatTime12h(hhmm) {
  if (!hhmm) return "—";
  const [hStr, mStr] = hhmm.split(":");
  let h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return hhmm;
  const period = h >= 12 ? "PM" : "AM";
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${mStr} ${period}`;
}

// YYYY-MM-DD, local date parts — used in the export filename.
function formatExportDate(value) {
  const d = value ? new Date(value) : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Loads a same-origin (webpack-bundled) image into a data URL via canvas,
// so it can be embedded with jsPDF's addImage — same helper used by the
// Teacher/Admin Attendance export pages.
function loadImageAsDataUrl(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      try {
        resolve(canvas.toDataURL("image/png"));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = reject;
    img.src = src;
  });
}

function TeacherAttendanceAnalytics() {
  const userId = localStorage.getItem("userId");

  const [teacherId, setTeacherId] = useState("");
  const [teacherName, setTeacherName] = useState("");
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState(emptyFilters);

  // Options for the "Scheduled Class" dropdown — real ClassSession
  // occurrences matching the current Subject/Grade/Class Type/Date, timetable-style.
  const [scheduledClasses, setScheduledClasses] = useState([]);
  const [loadingScheduledClasses, setLoadingScheduledClasses] = useState(false);

  useEffect(() => {
    const loadTeacher = async () => {
      try {
        const res = await axios.get(`http://localhost:5000/api/teachers/user/${userId}`);
        setTeacherId(res.data._id);
        setTeacherName(res.data.name || "");
      } catch (err) {
        console.log(err);
        setError("Unable to load your teacher profile.");
        setLoading(false);
      }
    };
    if (userId) loadTeacher();
  }, [userId]);

  useEffect(() => {
    if (!teacherId) return;
    loadAnalytics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teacherId, filters]);

  // Populates the "Scheduled Class" dropdown — refreshes whenever the
  // scoping filters change, timetable-style: pick a date (and optionally
  // narrow by subject/grade/class type) and see exactly what's on it.
  useEffect(() => {
    if (!teacherId || !filters.date) {
      setScheduledClasses([]);
      return;
    }
    const loadScheduledClasses = async () => {
      setLoadingScheduledClasses(true);
      try {
        const params = { teacherId, date: filters.date };
        if (filters.subject) params.subject = filters.subject;
        if (filters.grade) params.grade = filters.grade;
        if (filters.classType) params.classType = filters.classType;
        const res = await axios.get("http://localhost:5000/api/sessions/filter", { params });
        setScheduledClasses(res.data?.data || []);
      } catch (err) {
        console.log(err);
        setScheduledClasses([]);
      } finally {
        setLoadingScheduledClasses(false);
      }
    };
    loadScheduledClasses();
  }, [teacherId, filters.subject, filters.grade, filters.classType, filters.date]);

  const loadAnalytics = async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (filters.subject) params.subject = filters.subject;
      if (filters.grade) params.grade = filters.grade;
      if (filters.classType) params.classType = filters.classType;
      if (filters.date) {
        params.date = filters.date;
      } else if (filters.month) {
        params.month = filters.month;
      }
      if (filters.sessionId) params.sessionId = filters.sessionId;

      const res = await axios.get(`http://localhost:5000/api/attendance-analytics/teacher/${teacherId}`, { params });
      setData(res.data?.data || emptyData);
    } catch (err) {
      console.log(err);
      setError(err.response?.data?.message || "Unable to load attendance analytics right now.");
      setData(emptyData);
    } finally {
      setLoading(false);
    }
  };

  const updateFilter = (key, value) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      // Month (a whole month) and Date (one specific day) are mutually
      // exclusive on the backend — picking one clears the other so
      // there's no ambiguity about which scope applies.
      if (key === "month" && value) next.date = "";
      if (key === "date" && value) next.month = "";
      // Changing any scope filter invalidates whichever specific class
      // was previously selected — the dropdown refreshes and the teacher
      // re-picks from the new list rather than keeping a stale selection.
      if (key !== "sessionId") next.sessionId = "";
      return next;
    });
  };

  const clearFilters = () => setFilters(emptyFilters);

  const { summary, monthlyTrend, weeklyAttendance, statusDistribution, topStudents, atRiskStudents, filterOptions } = data;

  // ================= EXPORTS =================
  // Exports exactly what's already on screen — the same summary/
  // statusDistribution/topStudents/atRiskStudents the cards, charts and
  // tables render from, so the export can never disagree with the page.
  // No new API calls, no recalculation.
  const selectedScheduledClass = scheduledClasses.find((c) => c.sessionId === filters.sessionId);
  const filterSummaryParts = [];
  if (filters.subject) filterSummaryParts.push(`Subject: ${filters.subject}`);
  if (filters.grade) filterSummaryParts.push(`Grade: ${filters.grade}`);
  if (filters.classType) filterSummaryParts.push(`Class Type: ${filters.classType}`);
  if (filters.month) filterSummaryParts.push(`Month: ${filters.month}`);
  if (filters.date) filterSummaryParts.push(`Date: ${filters.date}`);
  if (selectedScheduledClass) {
    filterSummaryParts.push(
      `Class: ${formatTime12h(selectedScheduledClass.meetingStartTime)} - ${formatTime12h(selectedScheduledClass.meetingEndTime)}`
    );
  }
  const filterSummaryLine = filterSummaryParts.length > 0 ? filterSummaryParts.join("  |  ") : "All classes";
  const filenameBase = `TeacherAttendanceAnalytics_${formatExportDate(new Date())}`;

  const handleExportPDF = async () => {
    const doc = new jsPDF({ orientation: "landscape" });

    try {
      const logoDataUrl = await loadImageAsDataUrl(logo);
      doc.addImage(logoDataUrl, "PNG", 14, 8, 20, 16);
    } catch (err) {
      console.log("Logo failed to load for PDF export (continuing without it):", err);
    }

    doc.setFontSize(16);
    doc.setFont(undefined, "bold");
    doc.text("O'Guru Online", 38, 16);

    doc.setFontSize(10);
    doc.setFont(undefined, "normal");
    doc.text("Teacher Attendance Analytics Report", 38, 23);
    doc.text(pdfSafe(`Teacher: ${teacherName || "-"}`), 38, 29);
    doc.text(pdfSafe(`Filters: ${filterSummaryLine}`), 38, 35);
    doc.text(`Generated: ${formatExportDate(new Date())}`, 38, 41);

    doc.setFontSize(11);
    doc.setFont(undefined, "bold");
    doc.text("Summary", 14, 52);

    doc.setFont(undefined, "normal");
    doc.setFontSize(10);
    const summaryLines = [
      `Total Classes: ${summary.totalClasses}`,
      `Total Students: ${summary.totalStudents}`,
      `Overall Attendance %: ${summary.avgAttendancePct}%`,
      `Present: ${statusDistribution.Present}`,
      `Late: ${statusDistribution.Late}`,
      `Left Early: ${statusDistribution["Left Early"]}`,
      `Absent: ${statusDistribution.Absent}`,
      `Average Class Duration: ${summary.avgClassDurationMinutes} min`,
    ];
    summaryLines.forEach((line, i) => doc.text(line, 14, 59 + i * 6));

    let nextY = 59 + summaryLines.length * 6 + 8;

    doc.setFontSize(11);
    doc.setFont(undefined, "bold");
    doc.text("Top Students", 14, nextY);
    autoTable(doc, {
      startY: nextY + 4,
      head: [["Student Name", "Attendance %", "Present", "Late", "Left Early"]],
      body: pdfSafeRows(topStudents.map((s) => [s.studentName, `${s.attendancePct}%`, s.present, s.late, s.leftEarly])),
      headStyles: { fillColor: [0, 24, 69] },
      styles: { fontSize: 9 },
    });

    nextY = doc.lastAutoTable.finalY + 10;
    doc.setFontSize(11);
    doc.setFont(undefined, "bold");
    doc.text(`Students At Risk (below ${AT_RISK_THRESHOLD}%)`, 14, nextY);
    autoTable(doc, {
      startY: nextY + 4,
      head: [["Student Name", "Attendance %", "Risk Status"]],
      body: pdfSafeRows(atRiskStudents.map((s) => [s.studentName, `${s.attendancePct}%`, riskStatusFor(s.attendancePct).label])),
      headStyles: { fillColor: [0, 24, 69] },
      styles: { fontSize: 9 },
    });

    doc.save(`${filenameBase}.pdf`);
  };

  const handleExportExcel = () => {
    const rows = [
      ["O'Guru Online"],
      ["Teacher Attendance Analytics Report"],
      [`Teacher: ${teacherName || "-"}`],
      [`Filters: ${filterSummaryLine}`],
      [`Generated: ${formatExportDate(new Date())}`],
      [],
      ["Summary"],
      ["Total Classes", summary.totalClasses],
      ["Total Students", summary.totalStudents],
      ["Overall Attendance %", `${summary.avgAttendancePct}%`],
      ["Present", statusDistribution.Present],
      ["Late", statusDistribution.Late],
      ["Left Early", statusDistribution["Left Early"]],
      ["Absent", statusDistribution.Absent],
      ["Average Class Duration (min)", summary.avgClassDurationMinutes],
      [],
      ["Top Students"],
      ["Student Name", "Attendance %", "Present", "Late", "Left Early"],
      ...topStudents.map((s) => [s.studentName, `${s.attendancePct}%`, s.present, s.late, s.leftEarly]),
      [],
      [`Students At Risk (below ${AT_RISK_THRESHOLD}%)`],
      ["Student Name", "Attendance %", "Risk Status"],
      ...atRiskStudents.map((s) => [s.studentName, `${s.attendancePct}%`, riskStatusFor(s.attendancePct).label]),
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    const colWidths = [];
    rows.forEach((row) => {
      row.forEach((cell, i) => {
        const len = String(cell ?? "").length;
        colWidths[i] = Math.max(colWidths[i] || 10, len + 2);
      });
    });
    worksheet["!cols"] = colWidths.map((w) => ({ wch: w }));

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Attendance Analytics");
    XLSX.writeFile(workbook, `${filenameBase}.xlsx`);
  };

  const SummaryCard = ({ icon, iconBg, iconColor, value, label }) => (
    <div className="col-6 col-md-4 col-lg-3">
      <div className="card border-0 shadow-sm rounded-4 h-100">
        <div className="card-body d-flex align-items-center gap-3">
          <div
            className="d-flex align-items-center justify-content-center rounded-3 flex-shrink-0"
            style={{ width: 44, height: 44, background: iconBg, color: iconColor }}
          >
            {icon}
          </div>
          <div>
            <div className="fw-bold" style={{ fontSize: 22, lineHeight: 1 }}>{value}</div>
            <div className="text-muted" style={{ fontSize: 12 }}>{label}</div>
          </div>
        </div>
      </div>
    </div>
  );

  const monthlyChartData = {
    labels: monthlyTrend.map((m) => m.month),
    datasets: [
      {
        label: "Attendance %",
        data: monthlyTrend.map((m) => m.attendancePct),
        borderColor: COLORS.primary,
        backgroundColor: "rgba(255,146,4,0.15)",
        tension: 0.3,
        fill: true,
      },
    ],
  };

  const statusChartData = {
    labels: ["Present", "Late", "Left Early", "Absent"],
    datasets: [
      {
        data: [statusDistribution.Present, statusDistribution.Late, statusDistribution["Left Early"], statusDistribution.Absent],
        backgroundColor: [COLORS.success, COLORS.primary, COLORS.danger, COLORS.secondary],
        borderWidth: 0,
      },
    ],
  };

  const weeklyChartData = {
    labels: weeklyAttendance.map((w) => w.week),
    datasets: [
      {
        label: "Attendance %",
        data: weeklyAttendance.map((w) => w.attendancePct),
        backgroundColor: COLORS.navy,
        borderRadius: 4,
      },
    ],
  };

  const lineBarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: { y: { beginAtZero: true, max: 100, ticks: { callback: (v) => `${v}%` } } },
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: "bottom" } },
  };

  return (
    <div className="d-flex" style={{ minHeight: "100vh" }}>
      <TeacherSidebar />

      <div className="flex-grow-1" style={{ background: "#F4F6FB", minHeight: "100vh" }}>
        <TeacherTopNavbar title="Attendance Analytics" />

        <div className="container-fluid p-4">
          {/* Filters */}
          <div className="card border-0 shadow-sm rounded-4 mb-4">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <div className="d-flex align-items-center gap-2">
                  <FunnelFill size={14} color={COLORS.navy} />
                  <h6 className="fw-bold mb-0">Filters</h6>
                </div>
                <div className="d-flex gap-2">
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm"
                    disabled={summary.totalClasses === 0}
                    onClick={handleExportPDF}
                  >
                    📄 Export PDF
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-success btn-sm"
                    disabled={summary.totalClasses === 0}
                    onClick={handleExportExcel}
                  >
                    📊 Export Excel
                  </button>
                </div>
              </div>
              <div className="row g-3 align-items-end">
                <div className="col-6 col-md-2">
                  <label className="form-label small text-muted mb-1">Subject</label>
                  <select className="form-select form-select-sm" value={filters.subject} onChange={(e) => updateFilter("subject", e.target.value)}>
                    <option value="">All</option>
                    {filterOptions.subjects.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="col-6 col-md-2">
                  <label className="form-label small text-muted mb-1">Grade</label>
                  <select className="form-select form-select-sm" value={filters.grade} onChange={(e) => updateFilter("grade", e.target.value)}>
                    <option value="">All</option>
                    {filterOptions.grades.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div className="col-6 col-md-2">
                  <label className="form-label small text-muted mb-1">Class Type</label>
                  <select className="form-select form-select-sm" value={filters.classType} onChange={(e) => updateFilter("classType", e.target.value)}>
                    <option value="">All</option>
                    {filterOptions.classTypes.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="col-6 col-md-2">
                  <label className="form-label small text-muted mb-1">Month</label>
                  <input type="month" className="form-control form-control-sm" value={filters.month} onChange={(e) => updateFilter("month", e.target.value)} />
                </div>
                <div className="col-6 col-md-2">
                  <label className="form-label small text-muted mb-1">Date</label>
                  <input type="date" className="form-control form-control-sm" value={filters.date} onChange={(e) => updateFilter("date", e.target.value)} />
                </div>
                <div className="col-12 col-md-3">
                  <label className="form-label small text-muted mb-1">Scheduled Class</label>
                  <select
                    className="form-select form-select-sm"
                    value={filters.sessionId}
                    onChange={(e) => updateFilter("sessionId", e.target.value)}
                    disabled={!filters.date}
                  >
                    <option value="">
                      {loadingScheduledClasses
                        ? "Loading classes..."
                        : filters.date
                        ? "All classes on this date"
                        : "Select a date first"}
                    </option>
                    {scheduledClasses.map((c) => (
                      <option key={c.sessionId} value={c.sessionId}>
                        {c.subject} | {c.grade} | {c.classType || "—"} | {formatTime12h(c.meetingStartTime)} - {formatTime12h(c.meetingEndTime)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {(filters.subject || filters.grade || filters.classType || filters.month || filters.date || filters.sessionId) && (
                <button type="button" className="btn btn-link btn-sm px-0 mt-2" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {loading ? (
            <div className="text-center text-muted py-5">
              <div className="spinner-border text-primary mb-3" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="mb-0">Loading attendance analytics...</p>
            </div>
          ) : error ? (
            <div className="alert alert-danger d-flex align-items-center gap-2" role="alert">
              <ExclamationTriangleFill size={16} />
              <span>{error}</span>
            </div>
          ) : (
            <>
              {/* Summary cards */}
              <div className="row g-3 mb-4">
                <SummaryCard icon={<CollectionPlayFill size={18} />} iconBg="rgba(0,24,69,0.08)" iconColor={COLORS.navy} value={summary.totalClasses} label="Total Classes" />
                <SummaryCard icon={<PeopleFill size={18} />} iconBg="rgba(0,24,69,0.08)" iconColor={COLORS.navy} value={summary.totalStudents} label="Total Students" />
                <SummaryCard icon={<GraphUp size={18} />} iconBg="rgba(99,102,241,0.14)" iconColor="#6366f1" value={`${summary.avgAttendancePct}%`} label="Overall Attendance %" />
                <SummaryCard icon={<CheckCircleFill size={18} />} iconBg="rgba(22,163,74,0.14)" iconColor={COLORS.success} value={statusDistribution.Present} label="Present Sessions" />
                <SummaryCard icon={<ClockHistory size={18} />} iconBg="rgba(255,146,4,0.14)" iconColor={COLORS.primary} value={statusDistribution.Late} label="Late Sessions" />
                <SummaryCard icon={<XCircleFill size={18} />} iconBg="rgba(220,53,69,0.12)" iconColor={COLORS.danger} value={statusDistribution["Left Early"]} label="Left Early Sessions" />
                <SummaryCard icon={<XCircleFill size={18} />} iconBg="rgba(108,117,125,0.14)" iconColor={COLORS.secondary} value={statusDistribution.Absent} label="Absent Sessions" />
                <SummaryCard icon={<StopwatchFill size={18} />} iconBg="rgba(0,24,69,0.08)" iconColor={COLORS.navy} value={`${summary.avgClassDurationMinutes} min`} label="Average Class Duration" />
              </div>

              {/* Charts */}
              <div className="row g-3 mb-4">
                <div className="col-lg-5">
                  <div className="card border-0 shadow-sm rounded-4 h-100">
                    <div className="card-body">
                      <h6 className="fw-bold mb-3">Monthly Attendance Trend</h6>
                      {monthlyTrend.length === 0 ? (
                        <p className="text-muted text-center py-5 mb-0">No data for this range.</p>
                      ) : (
                        <div style={{ height: 260 }}>
                          <Line data={monthlyChartData} options={lineBarOptions} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="col-lg-3">
                  <div className="card border-0 shadow-sm rounded-4 h-100">
                    <div className="card-body">
                      <h6 className="fw-bold mb-3">Attendance Status Distribution</h6>
                      {summary.totalClasses === 0 ? (
                        <p className="text-muted text-center py-5 mb-0">No data for this range.</p>
                      ) : (
                        <div style={{ height: 260 }}>
                          <Doughnut data={statusChartData} options={doughnutOptions} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="col-lg-4">
                  <div className="card border-0 shadow-sm rounded-4 h-100">
                    <div className="card-body">
                      <h6 className="fw-bold mb-3">Weekly Attendance</h6>
                      {weeklyAttendance.length === 0 ? (
                        <p className="text-muted text-center py-5 mb-0">No data for this range.</p>
                      ) : (
                        <div style={{ height: 260 }}>
                          <Bar data={weeklyChartData} options={lineBarOptions} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Top Students + At Risk */}
              <div className="row g-3">
                <div className="col-lg-7">
                  <div className="card border-0 shadow-sm rounded-4 h-100">
                    <div className="card-body">
                      <div className="d-flex align-items-center gap-2 mb-3">
                        <TrophyFill size={16} color={COLORS.primary} />
                        <h6 className="fw-bold mb-0">Top Students</h6>
                      </div>
                      {topStudents.length === 0 ? (
                        <p className="text-muted text-center py-4 mb-0">No attendance data yet.</p>
                      ) : (
                        <div className="table-responsive">
                          <table className="table table-hover align-middle">
                            <thead>
                              <tr className="text-muted small text-uppercase">
                                <th>Student Name</th>
                                <th>Attendance %</th>
                                <th>Present</th>
                                <th>Late</th>
                                <th>Left Early</th>
                              </tr>
                            </thead>
                            <tbody>
                              {topStudents.map((s) => (
                                <tr key={s.studentId}>
                                  <td className="fw-bold">{s.studentName}</td>
                                  <td>
                                    <span className="badge bg-success">{s.attendancePct}%</span>
                                  </td>
                                  <td>{s.present}</td>
                                  <td>{s.late}</td>
                                  <td>{s.leftEarly}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="col-lg-5">
                  <div className="card border-0 shadow-sm rounded-4 h-100">
                    <div className="card-body">
                      <div className="d-flex align-items-center gap-2 mb-3">
                        <ExclamationTriangleFill size={16} color={COLORS.danger} />
                        <h6 className="fw-bold mb-0">Students At Risk</h6>
                        <span className="text-muted small">(below {AT_RISK_THRESHOLD}%)</span>
                      </div>
                      {atRiskStudents.length === 0 ? (
                        <p className="text-muted text-center py-4 mb-0">No students below {AT_RISK_THRESHOLD}% attendance.</p>
                      ) : (
                        <div className="table-responsive">
                          <table className="table table-hover align-middle">
                            <thead>
                              <tr className="text-muted small text-uppercase">
                                <th>Student Name</th>
                                <th>Attendance %</th>
                                <th>Risk Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {atRiskStudents.map((s) => {
                                const risk = riskStatusFor(s.attendancePct);
                                return (
                                  <tr key={s.studentId}>
                                    <td className="fw-bold">{s.studentName}</td>
                                    <td>
                                      <span className="badge bg-danger">{s.attendancePct}%</span>
                                    </td>
                                    <td>
                                      <span className={risk.className}>{risk.label}</span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default TeacherAttendanceAnalytics;
